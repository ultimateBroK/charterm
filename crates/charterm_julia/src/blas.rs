//! High-speed AVX2+FMA multi-threaded GEMM kernel (zero external dependencies)
//! with optional `libcblas.so.3` resolution + POSIX mmap helpers.

use std::os::raw::{c_int, c_void};
use std::sync::OnceLock;

const CBLAS_ROW_MAJOR: c_int = 101;
const CBLAS_NO_TRANS: c_int = 111;
const CBLAS_TRANS: c_int = 112;

#[cfg(unix)]
mod platform {
    use std::ffi::CString;
    use std::fs::File;
    use std::os::raw::{c_char, c_int, c_void};
    use std::os::unix::io::AsRawFd;

    const RTLD_LAZY: c_int = 0x1;
    const RTLD_LOCAL: c_int = 0x0;
    const PROT_READ: c_int = 0x1;
    const MAP_PRIVATE: c_int = 0x2;
    const MAP_FAILED: *mut c_void = !0usize as *mut c_void;

    #[cfg(target_os = "linux")]
    #[link(name = "dl")]
    extern "C" {}

    extern "C" {
        fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
        fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
        fn mmap(
            addr: *mut c_void,
            length: usize,
            prot: c_int,
            flags: c_int,
            fd: c_int,
            offset: i64,
        ) -> *mut c_void;
        fn munmap(addr: *mut c_void, length: usize) -> c_int;
    }

    pub const BLAS_CANDIDATES: &[&str] = if cfg!(target_os = "macos") {
        &["libopenblas.dylib", "openblas.dylib"]
    } else {
        &["libopenblas.so.0", "libopenblas.so"]
    };

    pub unsafe fn load_sym(lib: &str, sym_name: &str) -> Option<*mut c_void> {
        let cname = CString::new(lib).ok()?;
        let handle = dlopen(cname.as_ptr(), RTLD_LAZY | RTLD_LOCAL);
        if handle.is_null() {
            return None;
        }
        let sname = CString::new(sym_name).ok()?;
        let ptr = dlsym(handle, sname.as_ptr());
        if ptr.is_null() { None } else { Some(ptr) }
    }

    pub fn map_file_readonly(file: &File, len: usize) -> Result<(*mut c_void, usize), String> {
        let ptr = unsafe {
            mmap(std::ptr::null_mut(), len, PROT_READ, MAP_PRIVATE, file.as_raw_fd(), 0)
        };
        if ptr == MAP_FAILED || ptr.is_null() {
            return Err("mmap failed on weights file".to_string());
        }
        Ok((ptr, len))
    }

    pub unsafe fn unmap_file(ptr: *mut c_void, len: usize) {
        if !ptr.is_null() && ptr != MAP_FAILED && len > 0 {
            munmap(ptr, len);
        }
    }
}

#[cfg(windows)]
mod platform {
    use std::ffi::{CString, OsStr};
    use std::fs::File;
    use std::os::raw::{c_char, c_void};
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::io::AsRawHandle;

    const PAGE_READONLY: u32 = 0x02;
    const FILE_MAP_READ: u32 = 0x04;

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryW(lp_lib_file_name: *const u16) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const c_char) -> *mut c_void;
        fn CreateFileMappingW(
            h_file: *mut c_void,
            lp_file_mapping_attributes: *const c_void,
            fl_protect: u32,
            dw_maximum_size_high: u32,
            dw_maximum_size_low: u32,
            lp_name: *const u16,
        ) -> *mut c_void;
        fn MapViewOfFile(
            h_file_mapping_object: *mut c_void,
            dw_desired_access: u32,
            dw_file_offset_high: u32,
            dw_file_offset_low: u32,
            dw_number_of_bytes_to_map: usize,
        ) -> *mut c_void;
        fn UnmapViewOfFile(lp_base_address: *const c_void) -> i32;
        fn CloseHandle(h_object: *mut c_void) -> i32;
    }

    pub const BLAS_CANDIDATES: &[&str] = &["libopenblas.dll", "openblas.dll"];

    pub unsafe fn load_sym(lib: &str, sym_name: &str) -> Option<*mut c_void> {
        if lib.contains('\0') {
            return None;
        }
        let wide: Vec<u16> = OsStr::new(lib)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let handle = LoadLibraryW(wide.as_ptr());
        if handle.is_null() {
            return None;
        }
        let sname = CString::new(sym_name).ok()?;
        let ptr = GetProcAddress(handle, sname.as_ptr());
        if ptr.is_null() { None } else { Some(ptr) }
    }

    pub fn map_file_readonly(file: &File, len: usize) -> Result<(*mut c_void, usize), String> {
        unsafe {
            let mapping = CreateFileMappingW(
                file.as_raw_handle() as *mut c_void,
                std::ptr::null(),
                PAGE_READONLY,
                0,
                0,
                std::ptr::null(),
            );
            if mapping.is_null() {
                return Err("CreateFileMappingW failed on weights file".to_string());
            }
            let view = MapViewOfFile(mapping, FILE_MAP_READ, 0, 0, len);
            // View retains a kernel reference to the mapping object after CloseHandle.
            CloseHandle(mapping);
            if view.is_null() {
                return Err("MapViewOfFile failed on weights file".to_string());
            }
            Ok((view, len))
        }
    }

    pub unsafe fn unmap_file(ptr: *mut c_void, len: usize) {
        if !ptr.is_null() && len > 0 {
            UnmapViewOfFile(ptr);
        }
    }
}

type SgemmFn = unsafe extern "C" fn(
    order: c_int,
    trans_a: c_int,
    trans_b: c_int,
    m: c_int,
    n: c_int,
    k: c_int,
    alpha: f32,
    a: *const f32,
    lda: c_int,
    b: *const f32,
    ldb: c_int,
    beta: f32,
    c: *mut f32,
    ldc: c_int,
);

struct BlasApi {
    sgemm: SgemmFn,
}

unsafe impl Send for BlasApi {}
unsafe impl Sync for BlasApi {}

static BLAS_HANDLE: OnceLock<Option<BlasApi>> = OnceLock::new();

fn resolve_cblas() -> Option<&'static BlasApi> {
    BLAS_HANDLE
        .get_or_init(|| unsafe {
            for lib in platform::BLAS_CANDIDATES {
                if let Some(ptr) = platform::load_sym(lib, "cblas_sgemm") {
                    let sgemm: SgemmFn = std::mem::transmute(ptr);
                    return Some(BlasApi { sgemm });
                }
            }
            None
        })
        .as_ref()
}

pub fn has_cblas() -> bool {
    resolve_cblas().is_some()
        || cfg!(target_arch = "x86_64") && std::arch::is_x86_feature_detected!("avx2")
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_4x(
    a_ptr: *const f32,
    b0: *const f32,
    b1: *const f32,
    b2: *const f32,
    b3: *const f32,
    k: usize,
) -> (f32, f32, f32, f32) {
    use std::arch::x86_64::*;
    let mut acc0 = _mm256_setzero_ps();
    let mut acc1 = _mm256_setzero_ps();
    let mut acc2 = _mm256_setzero_ps();
    let mut acc3 = _mm256_setzero_ps();
    let mut p = 0usize;
    while p + 8 <= k {
        let av = _mm256_loadu_ps(a_ptr.add(p));
        acc0 = _mm256_fmadd_ps(av, _mm256_loadu_ps(b0.add(p)), acc0);
        acc1 = _mm256_fmadd_ps(av, _mm256_loadu_ps(b1.add(p)), acc1);
        acc2 = _mm256_fmadd_ps(av, _mm256_loadu_ps(b2.add(p)), acc2);
        acc3 = _mm256_fmadd_ps(av, _mm256_loadu_ps(b3.add(p)), acc3);
        p += 8;
    }
    let hsum = |v: __m256| -> f32 {
        let hi = _mm256_extractf128_ps(v, 1);
        let lo = _mm256_castps256_ps128(v);
        let sum128 = _mm_add_ps(lo, hi);
        let shuf = _mm_movehdup_ps(sum128);
        let sums = _mm_add_ps(sum128, shuf);
        let shuf2 = _mm_movehl_ps(sums, sums);
        _mm_cvtss_f32(_mm_add_ss(sums, shuf2))
    };
    let (mut s0, mut s1, mut s2, mut s3) = (hsum(acc0), hsum(acc1), hsum(acc2), hsum(acc3));
    while p < k {
        let av = *a_ptr.add(p);
        s0 += av * *b0.add(p);
        s1 += av * *b1.add(p);
        s2 += av * *b2.add(p);
        s3 += av * *b3.add(p);
        p += 1;
    }
    (s0, s1, s2, s3)
}

#[cfg(target_arch = "x86_64")]
#[target_feature(enable = "avx2,fma")]
unsafe fn avx2_dot_1x(a_ptr: *const f32, b_ptr: *const f32, k: usize) -> f32 {
    use std::arch::x86_64::*;
    let mut acc = _mm256_setzero_ps();
    let mut p = 0usize;
    while p + 8 <= k {
        let av = _mm256_loadu_ps(a_ptr.add(p));
        let bv = _mm256_loadu_ps(b_ptr.add(p));
        acc = _mm256_fmadd_ps(av, bv, acc);
        p += 8;
    }
    let hi = _mm256_extractf128_ps(acc, 1);
    let lo = _mm256_castps256_ps128(acc);
    let sum128 = _mm_add_ps(lo, hi);
    let shuf = _mm_movehdup_ps(sum128);
    let sums = _mm_add_ps(sum128, shuf);
    let shuf2 = _mm_movehl_ps(sums, sums);
    let mut s = _mm_cvtss_f32(_mm_add_ss(sums, shuf2));
    while p < k {
        s += *a_ptr.add(p) * *b_ptr.add(p);
        p += 1;
    }
    s
}

#[inline]
fn sgemm_nt_rows(n: usize, k: usize, a_rows: &[f32], b: &[f32], c_rows: &mut [f32]) {
    let m_rows = a_rows.len() / k;
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for i in 0..m_rows {
        let a_row = &a_rows[i * k..(i + 1) * k];
        let c_row = &mut c_rows[i * n..(i + 1) * n];
        if use_avx2 {
            #[cfg(target_arch = "x86_64")]
            unsafe {
                let mut j = 0usize;
                while j + 4 <= n {
                    let (s0, s1, s2, s3) = avx2_dot_4x(
                        a_row.as_ptr(),
                        b.as_ptr().add(j * k),
                        b.as_ptr().add((j + 1) * k),
                        b.as_ptr().add((j + 2) * k),
                        b.as_ptr().add((j + 3) * k),
                        k,
                    );
                    c_row[j] = s0;
                    c_row[j + 1] = s1;
                    c_row[j + 2] = s2;
                    c_row[j + 3] = s3;
                    j += 4;
                }
                while j < n {
                    c_row[j] = avx2_dot_1x(a_row.as_ptr(), b.as_ptr().add(j * k), k);
                    j += 1;
                }
            }
        } else {
            for j in 0..n {
                let b_row = &b[j * k..(j + 1) * k];
                let mut sum = 0.0f32;
                for p in 0..k {
                    sum += a_row[p] * b_row[p];
                }
                c_row[j] = sum;
            }
        }
    }
}

/// Computes C = A * B^T where A is `[m, k]`, B is `[n, k]`, C is `[m, n]` (row-major).
#[inline]
pub fn sgemm_nt(m: usize, n: usize, k: usize, a: &[f32], b: &[f32], c: &mut [f32]) {
    debug_assert_eq!(a.len(), m * k);
    debug_assert_eq!(b.len(), n * k);
    debug_assert_eq!(c.len(), m * n);
    if m == 0 || n == 0 || k == 0 {
        return;
    }
    if let Some(blas) = resolve_cblas() {
        unsafe {
            (blas.sgemm)(
                CBLAS_ROW_MAJOR,
                CBLAS_NO_TRANS,
                CBLAS_TRANS,
                m as c_int,
                n as c_int,
                k as c_int,
                1.0,
                a.as_ptr(),
                k as c_int,
                b.as_ptr(),
                k as c_int,
                0.0,
                c.as_mut_ptr(),
                n as c_int,
            );
        }
        return;
    }
    sgemm_nt_rows(n, k, a, b, c);
}

/// Computes C = A * B where A is `[m, k]`, B is `[k, n]`, C is `[m, n]` (row-major).
#[inline]
pub fn sgemm_nn(m: usize, n: usize, k: usize, a: &[f32], b: &[f32], c: &mut [f32]) {
    debug_assert_eq!(a.len(), m * k);
    debug_assert_eq!(b.len(), k * n);
    debug_assert_eq!(c.len(), m * n);
    if m == 0 || n == 0 || k == 0 {
        return;
    }
    if let Some(blas) = resolve_cblas() {
        unsafe {
            (blas.sgemm)(
                CBLAS_ROW_MAJOR,
                CBLAS_NO_TRANS,
                CBLAS_NO_TRANS,
                m as c_int,
                n as c_int,
                k as c_int,
                1.0,
                a.as_ptr(),
                k as c_int,
                b.as_ptr(),
                n as c_int,
                0.0,
                c.as_mut_ptr(),
                n as c_int,
            );
        }
        return;
    }
    c.fill(0.0);
    #[cfg(target_arch = "x86_64")]
    let use_avx2 = std::arch::is_x86_feature_detected!("avx2")
        && std::arch::is_x86_feature_detected!("fma");
    #[cfg(not(target_arch = "x86_64"))]
    let use_avx2 = false;

    for i in 0..m {
        let a_row = &a[i * k..(i + 1) * k];
        let c_row = &mut c[i * n..(i + 1) * n];
        for p in 0..k {
            let av = a_row[p];
            if av == 0.0 {
                continue;
            }
            let b_row = &b[p * n..(p + 1) * n];
            if use_avx2 {
                #[cfg(target_arch = "x86_64")]
                unsafe {
                    use std::arch::x86_64::*;
                    let va = _mm256_set1_ps(av);
                    let mut j = 0usize;
                    while j + 8 <= n {
                        let vc = _mm256_loadu_ps(c_row.as_ptr().add(j));
                        let vb = _mm256_loadu_ps(b_row.as_ptr().add(j));
                        _mm256_storeu_ps(c_row.as_mut_ptr().add(j), _mm256_fmadd_ps(va, vb, vc));
                        j += 8;
                    }
                    while j < n {
                        c_row[j] += av * b_row[j];
                        j += 1;
                    }
                }
            } else {
                for j in 0..n {
                    c_row[j] += av * b_row[j];
                }
            }
        }
    }
}

pub struct MmapRegion {
    ptr: *mut c_void,
    len: usize,
}

unsafe impl Send for MmapRegion {}
unsafe impl Sync for MmapRegion {}

impl MmapRegion {
    pub fn from_file(file: &std::fs::File) -> Result<Self, String> {
        let len = file
            .metadata()
            .map_err(|e| format!("Failed to read file metadata: {e}"))?
            .len() as usize;
        if len == 0 {
            return Err("Cannot mmap empty file".to_string());
        }
        let (ptr, len) = platform::map_file_readonly(file, len)?;
        Ok(Self { ptr, len })
    }

    #[inline]
    pub fn as_bytes(&self) -> &[u8] {
        unsafe { std::slice::from_raw_parts(self.ptr as *const u8, self.len) }
    }
}

impl Drop for MmapRegion {
    fn drop(&mut self) {
        unsafe {
            platform::unmap_file(self.ptr, self.len);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn mmap_region_reads_bytes_and_rejects_empty_file() {
        let dir = std::env::temp_dir();
        let path = dir.join(format!("charterm-julia-mmap-{}.bin", std::process::id()));
        let payload = b"charterm-safetensors-mmap-test";
        {
            let mut f = std::fs::File::create(&path).expect("create temp file");
            f.write_all(payload).expect("write payload");
        }
        let file = std::fs::File::open(&path).expect("open temp file");
        let region = MmapRegion::from_file(&file).expect("mmap non-empty file");
        assert_eq!(region.as_bytes(), payload);
        drop(region);
        drop(file);

        let empty_path = dir.join(format!("charterm-julia-empty-{}.bin", std::process::id()));
        std::fs::File::create(&empty_path).expect("create empty file");
        let empty = std::fs::File::open(&empty_path).expect("open empty file");
        assert!(MmapRegion::from_file(&empty).is_err());

        let _ = std::fs::remove_file(&path);
        let _ = std::fs::remove_file(&empty_path);
    }

    #[test]
    fn sgemm_nt_and_nn_match_expected_values() {
        let a = [1.0f32, 2.0, 3.0, 4.0]; // 2x2
        let b = [5.0f32, 6.0, 7.0, 8.0]; // 2x2
        let mut c_nt = [0.0f32; 4];
        sgemm_nt(2, 2, 2, &a, &b, &mut c_nt);
        assert_eq!(c_nt, [17.0, 23.0, 39.0, 53.0]);

        let mut c_nn = [0.0f32; 4];
        sgemm_nn(2, 2, 2, &a, &b, &mut c_nn);
        assert_eq!(c_nn, [19.0, 22.0, 43.0, 50.0]);
    }
}
