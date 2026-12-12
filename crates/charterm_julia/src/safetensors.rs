//! Memory-mapped safetensors reader supporting zero-copy row lookups for large embedding tables
//! and aligned F32 vector extraction for active layer weights.

use std::collections::HashMap;
use std::fs::File;
use std::path::Path;

use serde::Deserialize;

use crate::blas::MmapRegion;

#[derive(Debug, Deserialize)]
struct TensorMeta {
    dtype: String,
    shape: Vec<usize>,
    data_offsets: [usize; 2],
}

pub struct SafeTensorView {
    pub shape: Vec<usize>,
    pub byte_start: usize,
    pub byte_end: usize,
}

pub struct SafeTensorsFile {
    mmap: MmapRegion,
    tensors: HashMap<String, SafeTensorView>,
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
        let data_len = bytes.len() - data_base;
        for (name, val) in raw_map {
            if name == "__metadata__" {
                continue;
            }
            let meta: TensorMeta = serde_json::from_value(val)
                .map_err(|e| format!("Malformed tensor metadata '{name}': {e}"))?;
            if meta.dtype != "F32" {
                return Err(format!("Unsupported dtype '{}' for '{name}' (expected F32)", meta.dtype));
            }
            let [start, end] = meta.data_offsets;
            if start > end || end > data_len {
                return Err(format!("Tensor '{name}' offsets out of bounds"));
            }
            let numel: usize = meta.shape.iter().copied().product();
            if (end - start) != numel * 4 {
                return Err(format!("Tensor '{name}' byte size mismatch"));
            }
            tensors.insert(
                name,
                SafeTensorView {
                    shape: meta.shape,
                    byte_start: data_base + start,
                    byte_end: data_base + end,
                },
            );
        }

        Ok(Self {
            mmap,
            tensors,
        })
    }

    pub fn view(&self, name: &str) -> Result<&SafeTensorView, String> {
        self.tensors
            .get(name)
            .ok_or_else(|| format!("Missing tensor '{name}' in model.safetensors"))
    }

    pub fn load_f32_vec(&self, name: &str) -> Result<(Vec<f32>, Vec<usize>), String> {
        let v = self.view(name)?;
        let byte_slice = &self.mmap.as_bytes()[v.byte_start..v.byte_end];
        let count = byte_slice.len() / 4;
        let mut out = vec![0.0f32; count];
        unsafe {
            std::ptr::copy_nonoverlapping(
                byte_slice.as_ptr(),
                out.as_mut_ptr() as *mut u8,
                byte_slice.len(),
            );
        }
        Ok((out, v.shape.clone()))
    }

    /// Reads row `row_idx` (width `cols`) directly from mmap into `dst` without materializing the whole matrix.
    #[inline]
    pub fn read_row_f32(&self, view: &SafeTensorView, row_idx: usize, cols: usize, dst: &mut [f32]) -> Result<(), String> {
        let offset = view.byte_start + row_idx * cols * 4;
        let end = offset + cols * 4;
        if end > view.byte_end || dst.len() < cols {
            return Err(format!("Row lookup {row_idx} out of bounds"));
        }
        let src = &self.mmap.as_bytes()[offset..end];
        unsafe {
            std::ptr::copy_nonoverlapping(src.as_ptr(), dst.as_mut_ptr() as *mut u8, cols * 4);
        }
        Ok(())
    }
}
