//! Cross-platform read-only POSIX / Win32 `mmap` helper (zero external dependencies).

#[cfg(unix)]
mod platform {
    use std::fs::File;
    use std::os::raw::{c_int, c_void};
    use std::os::unix::io::AsRawFd;

    const PROT_READ: c_int = 0x1;
    const MAP_PRIVATE: c_int = 0x2;
    const MAP_FAILED: *mut c_void = !0usize as *mut c_void;

    extern "C" {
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
    use std::fs::File;
    use std::os::raw::c_void;
    use std::os::windows::io::AsRawHandle;

    const PAGE_READONLY: u32 = 0x02;
    const FILE_MAP_READ: u32 = 0x04;

    #[link(name = "kernel32")]
    extern "system" {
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

use std::os::raw::c_void;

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
}
