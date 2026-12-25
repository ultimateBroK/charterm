//! Memory-mapped safetensors reader supporting F32, BF16, F16, I8, U8, I32 tensors
//! and `__metadata__` extraction for Julia-2 / Julia-2-Flash quantized checkpoints.

use std::collections::HashMap;
use std::fs::File;
use std::path::Path;

use serde::Deserialize;

use crate::blas::MmapRegion;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DType {
    F32,
    BF16,
    F16,
    I8,
    U8,
    I32,
}

impl DType {
    fn from_str(s: &str) -> Result<Self, String> {
        match s {
            "F32" => Ok(Self::F32),
            "BF16" => Ok(Self::BF16),
            "F16" => Ok(Self::F16),
            "I8" => Ok(Self::I8),
            "U8" => Ok(Self::U8),
            "I32" => Ok(Self::I32),
            other => Err(format!("Unsupported safetensors dtype '{other}'")),
        }
    }

    pub fn elem_size(self) -> usize {
        match self {
            Self::F32 | Self::I32 => 4,
            Self::BF16 | Self::F16 => 2,
            Self::I8 | Self::U8 => 1,
        }
    }
}

#[derive(Debug, Deserialize)]
struct TensorMeta {
    dtype: String,
    shape: Vec<usize>,
    data_offsets: [usize; 2],
}

#[derive(Debug, Clone)]
pub struct SafeTensorView {
    pub dtype: DType,
    pub shape: Vec<usize>,
    pub byte_start: usize,
    pub byte_end: usize,
}

pub struct SafeTensorsFile {
    mmap: MmapRegion,
    tensors: HashMap<String, SafeTensorView>,
    metadata: HashMap<String, String>,
}

#[inline]
pub fn bf16_to_f32(bits: u16) -> f32 {
    f32::from_bits((bits as u32) << 16)
}

#[inline]
pub fn f16_to_f32(bits: u16) -> f32 {
    let sign = ((bits & 0x8000) as u32) << 16;
    let exp = (bits >> 10) & 0x1F;
    let mant = (bits & 0x03FF) as u32;
    let out_bits = if exp == 0 {
        if mant == 0 {
            sign
        } else {
            // Subnormal f16 -> normal f32
            let mut m = mant;
            let mut e: i32 = -14;
            while (m & 0x0400) == 0 {
                m <<= 1;
                e -= 1;
            }
            m &= 0x03FF;
            let f32_exp = ((e + 127) as u32) << 23;
            sign | f32_exp | (m << 13)
        }
    } else if exp == 0x1F {
        sign | 0x7F80_0000 | (mant << 13)
    } else {
        let f32_exp = ((exp as i32 - 15 + 127) as u32) << 23;
        sign | f32_exp | (mant << 13)
    };
    f32::from_bits(out_bits)
}

impl SafeTensorsFile {
    pub fn open(path: &Path) -> Result<Self, String> {
        let file = File::open(path).map_err(|e| format!("Failed to open {}: {e}", path.display()))?;
        let mmap = MmapRegion::from_file(&file)?;
        let bytes = mmap.as_bytes();
        if bytes.len() < 8 {
            return Err("Invalid safetensors file: truncated header length".to_string());
        }
        let hdr_len = u64::from_le_bytes(bytes[0..8].try_into().unwrap()) as usize;
        let data_base = 8usize
            .checked_add(hdr_len)
            .ok_or("Safetensors header length overflow")?;
        if data_base > bytes.len() {
            return Err("Invalid safetensors file: header past EOF".to_string());
        }
        let hdr_slice = &bytes[8..data_base];
        let raw_map: HashMap<String, serde_json::Value> = serde_json::from_slice(hdr_slice)
            .map_err(|e| format!("Invalid safetensors JSON header: {e}"))?;

        let mut tensors = HashMap::with_capacity(raw_map.len());
        let mut metadata = HashMap::new();
        let data_len = bytes.len() - data_base;
        for (name, val) in raw_map {
            if name == "__metadata__" {
                if let Some(obj) = val.as_object() {
                    for (k, v) in obj {
                        if let Some(s) = v.as_str() {
                            metadata.insert(k.clone(), s.to_string());
                        }
                    }
                }
                continue;
            }
            let meta: TensorMeta = serde_json::from_value(val)
                .map_err(|e| format!("Malformed tensor metadata '{name}': {e}"))?;
            let dtype = DType::from_str(&meta.dtype)?;
            let [start, end] = meta.data_offsets;
            if start > end || end > data_len {
                return Err(format!("Tensor '{name}' offsets out of bounds"));
            }
            let numel: usize = meta.shape.iter().copied().product();
            if (end - start) != numel * dtype.elem_size() {
                return Err(format!(
                    "Tensor '{name}' byte size mismatch: got {}, expected {}",
                    end - start,
                    numel * dtype.elem_size()
                ));
            }
            tensors.insert(
                name,
                SafeTensorView {
                    dtype,
                    shape: meta.shape,
                    byte_start: data_base + start,
                    byte_end: data_base + end,
                },
            );
        }

        Ok(Self {
            mmap,
            tensors,
            metadata,
        })
    }

    pub fn metadata(&self, key: &str) -> Option<&str> {
        self.metadata.get(key).map(String::as_str)
    }

    pub fn has(&self, name: &str) -> bool {
        self.tensors.contains_key(name)
    }

    pub fn view(&self, name: &str) -> Result<&SafeTensorView, String> {
        self.tensors
            .get(name)
            .ok_or_else(|| format!("Missing tensor '{name}' in safetensors file"))
    }

    #[inline]
    pub fn raw_bytes(&self, view: &SafeTensorView) -> &[u8] {
        &self.mmap.as_bytes()[view.byte_start..view.byte_end]
    }

    pub fn load_string(&self, name: &str) -> Result<String, String> {
        let v = self.view(name)?;
        if v.dtype != DType::U8 {
            return Err(format!("Expected U8 metadata tensor '{name}', got {:?}", v.dtype));
        }
        String::from_utf8(self.raw_bytes(v).to_vec())
            .map_err(|e| format!("Invalid UTF-8 in tensor '{name}': {e}"))
    }

    /// Loads any floating-point tensor (`F32`, `BF16`, `F16`) converted into `Vec<f32>`.
    pub fn load_f32_vec(&self, name: &str) -> Result<(Vec<f32>, Vec<usize>), String> {
        let v = self.view(name)?;
        let bytes = self.raw_bytes(v);
        let out = match v.dtype {
            DType::F32 => {
                let count = bytes.len() / 4;
                let mut vec = vec![0.0f32; count];
                unsafe {
                    std::ptr::copy_nonoverlapping(
                        bytes.as_ptr(),
                        vec.as_mut_ptr() as *mut u8,
                        bytes.len(),
                    );
                }
                vec
            }
            DType::BF16 => bytes
                .chunks_exact(2)
                .map(|c| bf16_to_f32(u16::from_le_bytes([c[0], c[1]])))
                .collect(),
            DType::F16 => bytes
                .chunks_exact(2)
                .map(|c| f16_to_f32(u16::from_le_bytes([c[0], c[1]])))
                .collect(),
            other => {
                return Err(format!(
                    "Tensor '{name}' has non-float dtype {other:?}, expected F32/BF16/F16"
                ))
            }
        };
        Ok((out, v.shape.clone()))
    }

    pub fn load_f16_bits(&self, name: &str) -> Result<(Vec<u16>, Vec<usize>), String> {
        let v = self.view(name)?;
        if v.dtype != DType::F16 {
            return Err(format!("Tensor '{name}' expected F16, got {:?}", v.dtype));
        }
        let bytes = self.raw_bytes(v);
        let out = bytes
            .chunks_exact(2)
            .map(|c| u16::from_le_bytes([c[0], c[1]]))
            .collect();
        Ok((out, v.shape.clone()))
    }

    pub fn load_i8_vec(&self, name: &str) -> Result<(Vec<i8>, Vec<usize>), String> {
        let v = self.view(name)?;
        if v.dtype != DType::I8 {
            return Err(format!("Tensor '{name}' expected I8, got {:?}", v.dtype));
        }
        let bytes = self.raw_bytes(v);
        let out = bytes.iter().map(|&b| b as i8).collect();
        Ok((out, v.shape.clone()))
    }

    pub fn load_u8_vec(&self, name: &str) -> Result<(Vec<u8>, Vec<usize>), String> {
        let v = self.view(name)?;
        if v.dtype != DType::U8 {
            return Err(format!("Tensor '{name}' expected U8, got {:?}", v.dtype));
        }
        Ok((self.raw_bytes(v).to_vec(), v.shape.clone()))
    }

    pub fn load_i32_vec(&self, name: &str) -> Result<(Vec<i32>, Vec<usize>), String> {
        let v = self.view(name)?;
        if v.dtype != DType::I32 {
            return Err(format!("Tensor '{name}' expected I32, got {:?}", v.dtype));
        }
        let bytes = self.raw_bytes(v);
        let out = bytes
            .chunks_exact(4)
            .map(|c| i32::from_le_bytes([c[0], c[1], c[2], c[3]]))
            .collect();
        Ok((out, v.shape.clone()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn f16_and_bf16_conversions_match_ieee() {
        assert_eq!(f16_to_f32(0x0000), 0.0);
        assert_eq!(f16_to_f32(0x3C00), 1.0);
        assert_eq!(f16_to_f32(0xBC00), -1.0);
        assert_eq!(f16_to_f32(0x4000), 2.0);
        // smallest positive subnormal f16 = 2^-24
        assert!((f16_to_f32(0x0001) - 2.0f32.powi(-24)).abs() < 1e-12);
        assert_eq!(bf16_to_f32(0x3F80), 1.0);
        assert_eq!(bf16_to_f32(0xBF80), -1.0);
    }
}
