//! Runtime loader shared by eSpeak and ONNX Runtime. Callers own the handles.

pub(crate) use platform::{close, open, sym};

#[cfg(unix)]
mod platform {
    use std::ffi::{CStr, CString};
    use std::os::raw::{c_char, c_int, c_void};

    const RTLD_LAZY: c_int = 0x00001;
    const RTLD_LOCAL: c_int = 0x00000;

    #[cfg(target_os = "linux")]
    #[link(name = "dl")]
    extern "C" {}

    extern "C" {
        fn dlopen(filename: *const c_char, flags: c_int) -> *mut c_void;
        fn dlsym(handle: *mut c_void, symbol: *const c_char) -> *mut c_void;
        fn dlclose(handle: *mut c_void) -> c_int;
        fn dlerror() -> *const c_char;
    }

    pub fn open(name: &str) -> Result<*mut c_void, String> {
        let c_path = CString::new(name).map_err(|_| "Invalid library path".to_string())?;
        let h = unsafe { dlopen(c_path.as_ptr(), RTLD_LAZY | RTLD_LOCAL) };
        if h.is_null() {
            let err = unsafe {
                let p = dlerror();
                if p.is_null() {
                    String::new()
                } else {
                    CStr::from_ptr(p).to_string_lossy().into_owned()
                }
            };
            return Err(err);
        }
        Ok(h)
    }

    pub unsafe fn sym(handle: *mut c_void, name: &str) -> Result<*mut c_void, String> {
        let cname = CString::new(name).map_err(|e| e.to_string())?;
        let p = dlsym(handle, cname.as_ptr());
        if p.is_null() {
            Err(format!("{name} symbol missing"))
        } else {
            Ok(p)
        }
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            dlclose(handle);
        }
    }
}

#[cfg(windows)]
mod platform {
    use std::ffi::{CString, OsStr};
    use std::os::raw::{c_char, c_void};
    use std::os::windows::ffi::OsStrExt;

    const LOAD_WITH_ALTERED_SEARCH_PATH: u32 = 0x0000_0008;

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryExW(
            lp_lib_file_name: *const u16,
            h_file: *mut c_void,
            dw_flags: u32,
        ) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const c_char) -> *mut c_void;
        fn FreeLibrary(h_lib_module: *mut c_void) -> i32;
        fn GetLastError() -> u32;
    }

    pub fn open(name: &str) -> Result<*mut c_void, String> {
        if name.contains('\0') {
            return Err("Invalid library path containing NUL byte".to_string());
        }
        let wide: Vec<u16> = OsStr::new(name)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let flags = if name.contains('\\') || name.contains('/') {
            LOAD_WITH_ALTERED_SEARCH_PATH
        } else {
            0
        };
        let h = unsafe { LoadLibraryExW(wide.as_ptr(), std::ptr::null_mut(), flags) };
        if h.is_null() {
            let code = unsafe { GetLastError() };
            return Err(format!("LoadLibraryExW({name}) failed (Win32 error {code})"));
        }
        Ok(h)
    }

    pub unsafe fn sym(handle: *mut c_void, name: &str) -> Result<*mut c_void, String> {
        let cname = CString::new(name).map_err(|e| e.to_string())?;
        let p = GetProcAddress(handle, cname.as_ptr());
        if p.is_null() {
            Err(format!("{name} symbol missing"))
        } else {
            Ok(p)
        }
    }

    pub unsafe fn close(handle: *mut c_void) {
        if !handle.is_null() {
            FreeLibrary(handle);
        }
    }
}
