//! Runtime `dlopen` FFI bindings for `libonnxruntime.so` (zero link-time ORT dep).
#![allow(non_camel_case_types, non_snake_case, dead_code)]

use std::ffi::{CStr, CString};
use std::os::raw::{c_char, c_int, c_void};
use std::path::{Path, PathBuf};
use std::ptr::{null, null_mut};
use std::sync::Arc;

#[cfg(unix)]
mod dynlib {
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
mod dynlib {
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

pub enum OrtEnv {}
pub enum OrtStatus {}
pub enum OrtMemoryInfo {}
pub enum OrtSession {}
pub enum OrtValue {}
pub enum OrtRunOptions {}
pub enum OrtTypeInfo {}
pub enum OrtTensorTypeAndShapeInfo {}
pub enum OrtSessionOptions {}
pub enum OrtAllocator {}

pub type OrtStatusPtr = *mut OrtStatus;

#[repr(i32)]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum ONNXTensorElementDataType {
    Float = 1,
    Int64 = 7,
}

#[repr(C)]
struct OrtApiBase {
    get_api: unsafe extern "system" fn(version: u32) -> *const *const c_void,
    get_version_string: unsafe extern "system" fn() -> *const c_char,
}

// Exact Linux x86_64 slot indices verified against ort-sys 2.0.0-rc.15 `pub struct OrtApi`
const SLOT_GET_ERROR_MESSAGE: usize = 2;
const SLOT_CREATE_ENV: usize = 3;
const SLOT_CREATE_SESSION: usize = 7;
const SLOT_RUN: usize = 9;
const SLOT_CREATE_SESSION_OPTIONS: usize = 10;
const SLOT_SET_OPT_LEVEL: usize = 23;
const SLOT_SET_INTRA_OP_THREADS: usize = 24;
const SLOT_SET_INTER_OP_THREADS: usize = 25;
const SLOT_CREATE_TENSOR_WITH_DATA: usize = 49;
const SLOT_GET_TENSOR_MUTABLE_DATA: usize = 51;
const SLOT_GET_TENSOR_ELEMENT_TYPE: usize = 60;
const SLOT_GET_DIMENSIONS_COUNT: usize = 61;
const SLOT_GET_DIMENSIONS: usize = 62;
const SLOT_GET_TENSOR_TYPE_AND_SHAPE: usize = 65;
const SLOT_CREATE_CPU_MEMORY_INFO: usize = 69;
const SLOT_RELEASE_ENV: usize = 92;
const SLOT_RELEASE_STATUS: usize = 93;
const SLOT_RELEASE_MEMORY_INFO: usize = 94;
const SLOT_RELEASE_SESSION: usize = 95;
const SLOT_RELEASE_VALUE: usize = 96;
const SLOT_RELEASE_SHAPE_INFO: usize = 99;
const SLOT_RELEASE_SESSION_OPTIONS: usize = 100;

const ORT_API_VERSION_REQUEST: u32 = 14;
const ORT_LOGGING_LEVEL_ERROR: c_int = 3;
const ORT_ENABLE_ALL: c_int = 99;
const ORT_ARENA_ALLOCATOR: c_int = 1;
const ORT_MEM_TYPE_DEFAULT: c_int = 0;

type FnGetErrorMessage = unsafe extern "system" fn(status: *const OrtStatus) -> *const c_char;
type FnCreateEnv =
    unsafe extern "system" fn(level: c_int, logid: *const c_char, out: *mut *mut OrtEnv) -> OrtStatusPtr;
#[cfg(windows)]
type OrtChar = u16;
#[cfg(not(windows))]
type OrtChar = c_char;

type FnCreateSession = unsafe extern "system" fn(
    env: *const OrtEnv,
    model_path: *const OrtChar,
    options: *const OrtSessionOptions,
    out: *mut *mut OrtSession,
) -> OrtStatusPtr;
type FnRun = unsafe extern "system" fn(
    session: *mut OrtSession,
    run_options: *const OrtRunOptions,
    input_names: *const *const c_char,
    inputs: *const *const OrtValue,
    input_len: usize,
    output_names: *const *const c_char,
    output_len: usize,
    outputs: *mut *mut OrtValue,
) -> OrtStatusPtr;
type FnCreateSessionOptions =
    unsafe extern "system" fn(options: *mut *mut OrtSessionOptions) -> OrtStatusPtr;
type FnSetIntOption =
    unsafe extern "system" fn(options: *mut OrtSessionOptions, val: c_int) -> OrtStatusPtr;
type FnCreateTensorWithData = unsafe extern "system" fn(
    info: *const OrtMemoryInfo,
    data: *mut c_void,
    data_len: usize,
    shape: *const i64,
    shape_len: usize,
    elem_type: c_int,
    out: *mut *mut OrtValue,
) -> OrtStatusPtr;
type FnGetTensorMutableData =
    unsafe extern "system" fn(value: *mut OrtValue, out: *mut *mut c_void) -> OrtStatusPtr;
type FnGetTensorElementType =
    unsafe extern "system" fn(info: *const OrtTensorTypeAndShapeInfo, out: *mut c_int) -> OrtStatusPtr;
type FnGetDimensionsCount =
    unsafe extern "system" fn(info: *const OrtTensorTypeAndShapeInfo, out: *mut usize) -> OrtStatusPtr;
type FnGetDimensions = unsafe extern "system" fn(
    info: *const OrtTensorTypeAndShapeInfo,
    dim_values: *mut i64,
    dim_values_len: usize,
) -> OrtStatusPtr;
type FnGetTensorTypeAndShape = unsafe extern "system" fn(
    value: *const OrtValue,
    out: *mut *mut OrtTensorTypeAndShapeInfo,
) -> OrtStatusPtr;
type FnCreateCpuMemoryInfo = unsafe extern "system" fn(
    alloc_type: c_int,
    mem_type: c_int,
    out: *mut *mut OrtMemoryInfo,
) -> OrtStatusPtr;
type FnReleasePtr<T> = unsafe extern "system" fn(input: *mut T);

#[derive(Copy, Clone)]
struct OrtVtable {
    slots: *const *const c_void,
}

impl OrtVtable {
    unsafe fn slot<F: Copy>(&self, idx: usize) -> F {
        debug_assert!(!self.slots.is_null());
        let ptr = *self.slots.add(idx);
        std::mem::transmute_copy(&ptr)
    }

    unsafe fn check(&self, status: OrtStatusPtr) -> Result<(), String> {
        if status.is_null() {
            return Ok(());
        }
        let get_msg: FnGetErrorMessage = self.slot(SLOT_GET_ERROR_MESSAGE);
        let release_status: FnReleasePtr<OrtStatus> = self.slot(SLOT_RELEASE_STATUS);
        let msg_ptr = get_msg(status);
        let msg = if msg_ptr.is_null() {
            "Unknown ORT error".to_string()
        } else {
            CStr::from_ptr(msg_ptr).to_string_lossy().into_owned()
        };
        release_status(status);
        Err(msg)
    }
}

pub enum TensorInput<'a> {
    I64 {
        name: &'a str,
        data: &'a [i64],
        shape: &'a [i64],
    },
    F32 {
        name: &'a str,
        data: &'a [f32],
        shape: &'a [i64],
    },
}

struct DlHandle(*mut c_void);

impl Drop for DlHandle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                dynlib::close(self.0);
            }
        }
    }
}

struct OrtInner {
    api: OrtVtable,
    env: *mut OrtEnv,
    mem_info: *mut OrtMemoryInfo,
    // Dropped last so ORT objects are released before unloading shared library.
    _lib: DlHandle,
}

unsafe impl Send for OrtInner {}
unsafe impl Sync for OrtInner {}

impl Drop for OrtInner {
    fn drop(&mut self) {
        unsafe {
            if !self.mem_info.is_null() {
                let release: FnReleasePtr<OrtMemoryInfo> = self.api.slot(SLOT_RELEASE_MEMORY_INFO);
                release(self.mem_info);
            }
            if !self.env.is_null() {
                let release: FnReleasePtr<OrtEnv> = self.api.slot(SLOT_RELEASE_ENV);
                release(self.env);
            }
        }
    }
}

pub struct OrtRuntime {
    inner: Arc<OrtInner>,
}

pub struct OrtSessionHandle {
    _runtime: Arc<OrtInner>,
    session: *mut OrtSession,
}

unsafe impl Send for OrtSessionHandle {}

impl Drop for OrtSessionHandle {
    fn drop(&mut self) {
        unsafe {
            if !self.session.is_null() {
                let release: FnReleasePtr<OrtSession> =
                    self._runtime.api.slot(SLOT_RELEASE_SESSION);
                release(self.session);
            }
        }
    }
}

struct OrtValueGuard {
    api: OrtVtable,
    ptr: *mut OrtValue,
}

impl Drop for OrtValueGuard {
    fn drop(&mut self) {
        unsafe {
            if !self.ptr.is_null() {
                let release: FnReleasePtr<OrtValue> = self.api.slot(SLOT_RELEASE_VALUE);
                release(self.ptr);
            }
        }
    }
}

fn find_ort_library_candidates(_cwd: &Path) -> Vec<String> {
    let mut out = Vec::new();
    if let Ok(explicit) = std::env::var("CHARTERM_ORT_LIB") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            out.push(trimmed.to_string());
        }
    }

    #[cfg(windows)]
    {
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let sibling = dir.join("onnxruntime.dll");
                if sibling.is_file() {
                    out.push(sibling.to_string_lossy().into_owned());
                }
            }
        }
        out.push("onnxruntime.dll".to_string());
        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let py_root = Path::new(&local_app).join("Programs").join("Python");
            if let Ok(entries) = std::fs::read_dir(py_root) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if name.starts_with("Python") {
                        let dll = entry
                            .path()
                            .join("Lib")
                            .join("site-packages")
                            .join("onnxruntime")
                            .join("capi")
                            .join("onnxruntime.dll");
                        if dll.is_file() {
                            out.push(dll.to_string_lossy().into_owned());
                        }
                    }
                }
            }
        }
    }

    #[cfg(not(windows))]
    {
        for name in [
            "/usr/local/lib/libonnxruntime.so",
            "/usr/lib/libonnxruntime.so",
            "/usr/lib/x86_64-linux-gnu/libonnxruntime.so",
            "libonnxruntime.so",
            "libonnxruntime.so.1",
        ] {
            out.push(name.to_string());
        }

        collect_ort_in_python_lib(Path::new("/usr/local/lib"), &mut out);
        collect_ort_in_python_lib(Path::new("/usr/lib"), &mut out);
    }
    out
}

#[cfg(not(windows))]
fn collect_ort_in_python_lib(base: &Path, out: &mut Vec<String>) {
    if let Ok(entries) = std::fs::read_dir(base) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with("python3.") {
                let capi = entry.path().join("site-packages/onnxruntime/capi");
                push_capi_so(&capi, out);
            }
        }
    }
}

#[cfg(not(windows))]
fn push_capi_so(capi: &Path, out: &mut Vec<String>) {
    if let Ok(entries) = std::fs::read_dir(capi) {
        let mut matches: Vec<PathBuf> = entries
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                p.file_name()
                    .and_then(|n| n.to_str())
                    .map(|n| n.starts_with("libonnxruntime.so"))
                    .unwrap_or(false)
            })
            .collect();
        matches.sort();
        for p in matches {
            out.push(p.to_string_lossy().into_owned());
        }
    }
}

impl OrtRuntime {
    pub fn load(cwd: &Path) -> Result<Self, String> {
        let mut handle: *mut c_void = null_mut();
        let mut last_err = String::new();
        for candidate in find_ort_library_candidates(cwd) {
            match dynlib::open(&candidate) {
                Ok(h) => {
                    handle = h;
                    break;
                }
                Err(e) => last_err = e,
            }
        }
        if handle.is_null() {
            return Err(format!(
                "onnxruntime library not found (set CHARTERM_ORT_LIB): {last_err}"
            ));
        }

        let lib_guard = DlHandle(handle);

        let get_base: unsafe extern "system" fn() -> *const OrtApiBase = unsafe {
            let sym = dynlib::sym(lib_guard.0, "OrtGetApiBase")
                .map_err(|_| "OrtGetApiBase symbol missing in onnxruntime library".to_string())?;
            std::mem::transmute(sym)
        };

        let api_slots = unsafe {
            let base = get_base();
            if base.is_null() {
                return Err("OrtGetApiBase returned NULL".to_string());
            }
            let slots = ((*base).get_api)(ORT_API_VERSION_REQUEST);
            if slots.is_null() {
                return Err(format!(
                    "libonnxruntime.so rejected ORT API v{ORT_API_VERSION_REQUEST}"
                ));
            }
            slots
        };
        let api = OrtVtable { slots: api_slots };

        let logid = CString::new("charterm_tts").map_err(|e| e.to_string())?;
        let mut env: *mut OrtEnv = null_mut();
        let mut mem_info: *mut OrtMemoryInfo = null_mut();
        unsafe {
            let create_env: FnCreateEnv = api.slot(SLOT_CREATE_ENV);
            api.check(create_env(ORT_LOGGING_LEVEL_ERROR, logid.as_ptr(), &mut env))?;
            let create_mem: FnCreateCpuMemoryInfo = api.slot(SLOT_CREATE_CPU_MEMORY_INFO);
            if let Err(err) = api.check(create_mem(
                ORT_ARENA_ALLOCATOR,
                ORT_MEM_TYPE_DEFAULT,
                &mut mem_info,
            )) {
                let rel_env: FnReleasePtr<OrtEnv> = api.slot(SLOT_RELEASE_ENV);
                rel_env(env);
                return Err(err);
            }
        }

        Ok(Self {
            inner: Arc::new(OrtInner {
                api,
                env,
                mem_info,
                _lib: lib_guard,
            }),
        })
    }

    pub fn load_session(&self, model_path: &Path, intra_threads: usize) -> Result<OrtSessionHandle, String> {
        #[cfg(windows)]
        let model_buf: Vec<u16> = {
            use std::os::windows::ffi::OsStrExt;
            model_path
                .as_os_str()
                .encode_wide()
                .chain(std::iter::once(0))
                .collect()
        };
        #[cfg(not(windows))]
        let model_buf = {
            let path_str = model_path
                .to_str()
                .ok_or_else(|| format!("Non-UTF8 model path: {}", model_path.display()))?;
            CString::new(path_str).map_err(|e| e.to_string())?
        };
        let mut opts: *mut OrtSessionOptions = null_mut();
        let mut session: *mut OrtSession = null_mut();
        let api = self.inner.api;
        unsafe {
            let create_opts: FnCreateSessionOptions = api.slot(SLOT_CREATE_SESSION_OPTIONS);
            api.check(create_opts(&mut opts))?;
            let res = (|| -> Result<(), String> {
                let set_opt: FnSetIntOption = api.slot(SLOT_SET_OPT_LEVEL);
                api.check(set_opt(opts, ORT_ENABLE_ALL))?;
                let set_intra: FnSetIntOption = api.slot(SLOT_SET_INTRA_OP_THREADS);
                api.check(set_intra(opts, intra_threads as c_int))?;
                let set_inter: FnSetIntOption = api.slot(SLOT_SET_INTER_OP_THREADS);
                api.check(set_inter(opts, 1))?;
                let create_sess: FnCreateSession = api.slot(SLOT_CREATE_SESSION);
                api.check(create_sess(self.inner.env, model_buf.as_ptr(), opts, &mut session))?;
                Ok(())
            })();
            let rel_opts: FnReleasePtr<OrtSessionOptions> = api.slot(SLOT_RELEASE_SESSION_OPTIONS);
            rel_opts(opts);
            res?;
        }
        Ok(OrtSessionHandle {
            _runtime: Arc::clone(&self.inner),
            session,
        })
    }

    pub fn run_f32(
        &self,
        session: &OrtSessionHandle,
        inputs: &[TensorInput<'_>],
        output_name: &str,
    ) -> Result<Vec<f32>, String> {
        let mut input_cnames = Vec::with_capacity(inputs.len());
        let mut input_guards = Vec::with_capacity(inputs.len());
        let mut input_ptrs = Vec::with_capacity(inputs.len());

        let api = self.inner.api;
        let create_tensor: FnCreateTensorWithData =
            unsafe { api.slot(SLOT_CREATE_TENSOR_WITH_DATA) };

        for inp in inputs {
            let mut val: *mut OrtValue = null_mut();
            match inp {
                TensorInput::I64 { name, data, shape } => {
                    input_cnames.push(CString::new(*name).map_err(|e| e.to_string())?);
                    unsafe {
                        api.check(create_tensor(
                            self.inner.mem_info,
                            data.as_ptr() as *mut c_void,
                            std::mem::size_of_val(*data),
                            shape.as_ptr(),
                            shape.len(),
                            ONNXTensorElementDataType::Int64 as c_int,
                            &mut val,
                        ))?;
                    }
                }
                TensorInput::F32 { name, data, shape } => {
                    input_cnames.push(CString::new(*name).map_err(|e| e.to_string())?);
                    unsafe {
                        api.check(create_tensor(
                            self.inner.mem_info,
                            data.as_ptr() as *mut c_void,
                            std::mem::size_of_val(*data),
                            shape.as_ptr(),
                            shape.len(),
                            ONNXTensorElementDataType::Float as c_int,
                            &mut val,
                        ))?;
                    }
                }
            }
            input_ptrs.push(val as *const OrtValue);
            input_guards.push(OrtValueGuard { api, ptr: val });
        }

        let name_ptrs: Vec<*const c_char> = input_cnames.iter().map(|c| c.as_ptr()).collect();
        let out_cname = CString::new(output_name).map_err(|e| e.to_string())?;
        let out_name_ptr = out_cname.as_ptr();
        let mut out_val: *mut OrtValue = null_mut();

        unsafe {
            let run_fn: FnRun = api.slot(SLOT_RUN);
            api.check(run_fn(
                session.session,
                null(),
                name_ptrs.as_ptr(),
                input_ptrs.as_ptr(),
                input_ptrs.len(),
                &out_name_ptr,
                1,
                &mut out_val,
            ))?;
        }
        if out_val.is_null() {
            return Err("ONNX Runtime returned null output OrtValue".to_string());
        }
        let _out_guard = OrtValueGuard { api, ptr: out_val };
        drop(input_guards);

        unsafe {
            let get_shape: FnGetTensorTypeAndShape = api.slot(SLOT_GET_TENSOR_TYPE_AND_SHAPE);
            let mut shape_info: *mut OrtTensorTypeAndShapeInfo = null_mut();
            api.check(get_shape(out_val, &mut shape_info))?;

            let mut total_elems: usize = 1;
            let shape_res = (|| -> Result<(), String> {
                let get_elem_type: FnGetTensorElementType = api.slot(SLOT_GET_TENSOR_ELEMENT_TYPE);
                let mut elem_type: c_int = 0;
                api.check(get_elem_type(shape_info, &mut elem_type))?;
                if elem_type != ONNXTensorElementDataType::Float as c_int {
                    return Err(format!(
                        "Expected float32 ORT output tensor, got element type {elem_type}"
                    ));
                }

                let get_dims_cnt: FnGetDimensionsCount = api.slot(SLOT_GET_DIMENSIONS_COUNT);
                let mut ndims: usize = 0;
                api.check(get_dims_cnt(shape_info, &mut ndims))?;
                let mut dims = vec![0i64; ndims];
                if ndims > 0 {
                    let get_dims: FnGetDimensions = api.slot(SLOT_GET_DIMENSIONS);
                    api.check(get_dims(shape_info, dims.as_mut_ptr(), ndims))?;
                }
                for d in dims {
                    let dim_u = usize::try_from(d.max(0)).unwrap_or(0);
                    total_elems = total_elems
                        .checked_mul(dim_u)
                        .ok_or_else(|| "ORT output tensor element count overflow".to_string())?;
                }
                Ok(())
            })();
            let rel_shape: FnReleasePtr<OrtTensorTypeAndShapeInfo> =
                api.slot(SLOT_RELEASE_SHAPE_INFO);
            rel_shape(shape_info);
            shape_res?;

            let mut data_ptr: *mut c_void = null_mut();
            let get_data: FnGetTensorMutableData = api.slot(SLOT_GET_TENSOR_MUTABLE_DATA);
            api.check(get_data(out_val, &mut data_ptr))?;
            if data_ptr.is_null() || total_elems == 0 {
                return Ok(Vec::new());
            }
            let slice = std::slice::from_raw_parts(data_ptr as *const f32, total_elems);
            Ok(slice.to_vec())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn collects_ort_candidates_without_panic() {
        let candidates = find_ort_library_candidates(Path::new("."));
        if cfg!(windows) {
            assert!(candidates.iter().any(|c| c.eq_ignore_ascii_case("onnxruntime.dll")));
        } else if cfg!(target_os = "macos") {
            assert!(candidates.iter().any(|c| c.contains("libonnxruntime")));
        } else {
            assert!(candidates.iter().any(|c| c.contains("libonnxruntime.so")));
        }
    }
}
