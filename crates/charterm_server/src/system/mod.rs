use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct CpuStatTimes {
    pub user: u64,
    pub nice: u64,
    pub system: u64,
    pub idle: u64,
    pub iowait: u64,
    pub irq: u64,
    pub softirq: u64,
    pub steal: u64,
}

impl CpuStatTimes {
    pub fn total(self) -> u64 {
        self.user
            .saturating_add(self.nice)
            .saturating_add(self.system)
            .saturating_add(self.idle)
            .saturating_add(self.iowait)
            .saturating_add(self.irq)
            .saturating_add(self.softirq)
            .saturating_add(self.steal)
    }

    pub fn idle_total(self) -> u64 {
        self.idle.saturating_add(self.iowait)
    }
}

#[derive(Debug, Clone)]
pub struct SystemPrevSample {
    pub captured_at: Instant,
    pub cpu_total: CpuStatTimes,
    pub per_core: Vec<CpuStatTimes>,
    pub net_bytes: HashMap<String, (u64, u64)>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostIdentity {
    pub hostname: String,
    pub os_name: String,
    pub os_platform: &'static str,
    pub kernel_version: String,
    pub arch: &'static str,
    pub system_uptime_secs: u64,
    pub server_uptime_secs: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CpuUsageBreakdown {
    pub usage_pct: f64,
    pub user_pct: f64,
    pub system_pct: f64,
    pub iowait_pct: f64,
    pub idle_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CpuTelemetry {
    pub model: String,
    pub physical_cores: usize,
    pub logical_cores: usize,
    pub freq_mhz: Option<f64>,
    pub load_avg_1m: f64,
    pub load_avg_5m: f64,
    pub load_avg_15m: f64,
    pub breakdown: CpuUsageBreakdown,
    pub per_core_pct: Vec<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryTelemetry {
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub available_bytes: u64,
    pub cached_bytes: u64,
    pub buffers_bytes: u64,
    pub used_pct: f64,
    pub swap_total_bytes: u64,
    pub swap_used_bytes: u64,
    pub swap_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskMountTelemetry {
    pub device: String,
    pub mount_point: String,
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub available_bytes: u64,
    pub used_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseFootprint {
    pub main_db_bytes: u64,
    pub main_wal_bytes: u64,
    pub candle_db_bytes: u64,
    pub candle_wal_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ThermalSensorTelemetry {
    pub label: String,
    pub zone_type: String,
    pub temp_c: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryTelemetry {
    pub name: String,
    pub status: String,
    pub capacity_pct: f64,
    pub power_watts: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInterfaceTelemetry {
    pub name: String,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
    pub rx_bytes_per_sec: f64,
    pub tx_bytes_per_sec: f64,
    pub rx_errors: u64,
    pub tx_errors: u64,
    pub rx_drops: u64,
    pub tx_drops: u64,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SystemHealthAlert {
    pub severity: &'static str,
    pub code: &'static str,
    pub title_en: String,
    pub title_vi: String,
    pub detail_en: String,
    pub detail_vi: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemHostSnapshot {
    pub host: HostIdentity,
    pub cpu: CpuTelemetry,
    pub memory: MemoryTelemetry,
    pub disks: Vec<DiskMountTelemetry>,
    pub databases: DatabaseFootprint,
    pub thermals: Vec<ThermalSensorTelemetry>,
    pub batteries: Vec<BatteryTelemetry>,
    pub network: Vec<NetworkInterfaceTelemetry>,
    pub score: u8,
    pub status: &'static str,
    pub alerts: Vec<SystemHealthAlert>,
}

fn parse_cpu_fields(fields: &[&str]) -> CpuStatTimes {
    let field = |idx: usize| -> u64 {
        fields
            .get(idx)
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(0)
    };
    CpuStatTimes {
        user: field(0),
        nice: field(1),
        system: field(2),
        idle: field(3),
        iowait: field(4),
        irq: field(5),
        softirq: field(6),
        steal: field(7),
    }
}

pub fn parse_proc_stat(raw: &str) -> (CpuStatTimes, Vec<CpuStatTimes>) {
    let mut total = CpuStatTimes::default();
    let mut per_core = Vec::new();

    for line in raw.lines() {
        let mut parts = line.split_whitespace();
        let Some(tag) = parts.next() else {
            continue;
        };
        if tag == "cpu" {
            let fields: Vec<&str> = parts.collect();
            total = parse_cpu_fields(&fields);
        } else if let Some(suffix) = tag.strip_prefix("cpu") {
            if !suffix.is_empty() && suffix.bytes().all(|b| b.is_ascii_digit()) {
                let fields: Vec<&str> = parts.collect();
                per_core.push(parse_cpu_fields(&fields));
            }
        }
    }

    (total, per_core)
}

fn pct_of(part: u64, total: u64) -> f64 {
    if total == 0 {
        0.0
    } else {
        ((part as f64 / total as f64) * 100.0).clamp(0.0, 100.0)
    }
}

pub fn compute_cpu_breakdown(prev: CpuStatTimes, curr: CpuStatTimes) -> CpuUsageBreakdown {
    let d_total = curr.total().saturating_sub(prev.total());
    if d_total == 0 {
        return CpuUsageBreakdown {
            usage_pct: 0.0,
            user_pct: 0.0,
            system_pct: 0.0,
            iowait_pct: 0.0,
            idle_pct: 0.0,
        };
    }

    let d_idle_total = curr.idle_total().saturating_sub(prev.idle_total());
    let d_active = d_total.saturating_sub(d_idle_total);
    let d_user = curr
        .user
        .saturating_sub(prev.user)
        .saturating_add(curr.nice.saturating_sub(prev.nice));
    let d_system = curr
        .system
        .saturating_sub(prev.system)
        .saturating_add(curr.irq.saturating_sub(prev.irq))
        .saturating_add(curr.softirq.saturating_sub(prev.softirq))
        .saturating_add(curr.steal.saturating_sub(prev.steal));
    let d_iowait = curr.iowait.saturating_sub(prev.iowait);

    CpuUsageBreakdown {
        usage_pct: pct_of(d_active, d_total),
        user_pct: pct_of(d_user, d_total),
        system_pct: pct_of(d_system, d_total),
        iowait_pct: pct_of(d_iowait, d_total),
        idle_pct: pct_of(d_idle_total, d_total),
    }
}

pub fn compute_core_pct(prev: CpuStatTimes, curr: CpuStatTimes) -> f64 {
    let d_total = curr.total().saturating_sub(prev.total());
    if d_total == 0 {
        return 0.0;
    }
    let d_idle = curr.idle_total().saturating_sub(prev.idle_total());
    pct_of(d_total.saturating_sub(d_idle), d_total)
}

pub fn parse_proc_meminfo(raw: &str) -> MemoryTelemetry {
    let mut map: HashMap<&str, u64> = HashMap::new();

    for line in raw.lines() {
        let Some((key, rest)) = line.split_once(':') else {
            continue;
        };
        let mut tokens = rest.split_whitespace();
        let Some(val_str) = tokens.next() else {
            continue;
        };
        let Ok(val) = val_str.parse::<u64>() else {
            continue;
        };
        let unit = tokens.next().unwrap_or("kB");
        let bytes = if unit.eq_ignore_ascii_case("kB") {
            val.saturating_mul(1024)
        } else if unit.eq_ignore_ascii_case("mB") {
            val.saturating_mul(1024 * 1024)
        } else {
            val
        };
        map.insert(key.trim(), bytes);
    }

    let total_bytes = *map.get("MemTotal").unwrap_or(&0);
    let mem_free = *map.get("MemFree").unwrap_or(&0);
    let buffers_bytes = *map.get("Buffers").unwrap_or(&0);
    let cached_bytes = *map.get("Cached").unwrap_or(&0);
    let available_bytes = map
        .get("MemAvailable")
        .copied()
        .unwrap_or_else(|| {
            mem_free
                .saturating_add(buffers_bytes)
                .saturating_add(cached_bytes)
        })
        .min(total_bytes);

    let used_bytes = total_bytes.saturating_sub(available_bytes);
    let used_pct = if total_bytes > 0 {
        (used_bytes as f64 / total_bytes as f64) * 100.0
    } else {
        0.0
    };

    let swap_total_bytes = *map.get("SwapTotal").unwrap_or(&0);
    let swap_free_bytes = map.get("SwapFree").copied().unwrap_or(swap_total_bytes);
    let swap_used_bytes = swap_total_bytes.saturating_sub(swap_free_bytes);
    let swap_pct = if swap_total_bytes > 0 {
        (swap_used_bytes as f64 / swap_total_bytes as f64) * 100.0
    } else {
        0.0
    };

    MemoryTelemetry {
        total_bytes,
        used_bytes,
        available_bytes,
        cached_bytes,
        buffers_bytes,
        used_pct,
        swap_total_bytes,
        swap_used_bytes,
        swap_pct,
    }
}

fn is_pseudo_filesystem(device: &str, mount_point: &str) -> bool {
    matches!(
        device,
        "tmpfs" | "devtmpfs" | "squashfs" | "overlay" | "udev" | "none"
    ) || device.starts_with("tmpfs")
        || mount_point.starts_with("/snap/")
        || mount_point == "/boot/efi"
}

pub fn parse_df_posix(raw: &str) -> Vec<DiskMountTelemetry> {
    let mut disks = Vec::new();
    let mut seen_mounts = HashSet::new();
    let mut pending_device: Option<String> = None;

    for (idx, line) in raw.lines().enumerate() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        if idx == 0 && trimmed.starts_with("Filesystem") {
            continue;
        }

        let parts: Vec<&str> = trimmed.split_whitespace().collect();
        let (device, cols): (String, &[&str]) = if let Some(dev) = pending_device.take() {
            (dev, &parts)
        } else if parts.len() == 1 {
            pending_device = Some(parts[0].to_string());
            continue;
        } else if parts.len() >= 6 {
            (parts[0].to_string(), &parts[1..])
        } else {
            continue;
        };

        if cols.len() < 5 {
            continue;
        }

        let Ok(blocks_1k) = cols[0].parse::<u64>() else {
            continue;
        };
        let Ok(used_1k) = cols[1].parse::<u64>() else {
            continue;
        };
        let Ok(avail_1k) = cols[2].parse::<u64>() else {
            continue;
        };
        let cap_str = cols[3].trim_end_matches('%');
        let mount_point = cols[4..].join(" ");

        if is_pseudo_filesystem(&device, &mount_point) {
            continue;
        }
        if !seen_mounts.insert(mount_point.clone()) {
            continue;
        }

        let total_bytes = blocks_1k.saturating_mul(1024);
        let used_bytes = used_1k.saturating_mul(1024);
        let available_bytes = avail_1k.saturating_mul(1024);
        let used_pct = cap_str.parse::<f64>().unwrap_or_else(|_| {
            if total_bytes > 0 {
                (used_bytes as f64 / total_bytes as f64) * 100.0
            } else {
                0.0
            }
        });

        disks.push(DiskMountTelemetry {
            device,
            mount_point,
            total_bytes,
            used_bytes,
            available_bytes,
            used_pct,
        });
    }

    disks
}

pub fn parse_proc_net_dev(
    raw: &str,
    prev: Option<(&HashMap<String, (u64, u64)>, f64)>,
) -> (Vec<NetworkInterfaceTelemetry>, HashMap<String, (u64, u64)>) {
    let mut interfaces = Vec::new();
    let mut next_bytes = HashMap::new();

    for line in raw.lines() {
        let Some((lhs, rhs)) = line.split_once(':') else {
            continue;
        };
        let name = lhs.trim();
        if name.is_empty() || name == "lo" {
            continue;
        }

        let vals: Vec<u64> = rhs
            .split_whitespace()
            .filter_map(|t| t.parse::<u64>().ok())
            .collect();
        if vals.len() < 12 {
            continue;
        }

        let rx_bytes = vals[0];
        let rx_errors = vals[2];
        let rx_drops = vals[3];
        let tx_bytes = vals[8];
        let tx_errors = vals[10];
        let tx_drops = vals[11];

        let (rx_bytes_per_sec, tx_bytes_per_sec) = match prev {
            Some((prev_map, elapsed_secs)) if elapsed_secs > 0.0 => {
                if let Some(&(prev_rx, prev_tx)) = prev_map.get(name) {
                    (
                        rx_bytes.saturating_sub(prev_rx) as f64 / elapsed_secs,
                        tx_bytes.saturating_sub(prev_tx) as f64 / elapsed_secs,
                    )
                } else {
                    (0.0, 0.0)
                }
            }
            _ => (0.0, 0.0),
        };

        next_bytes.insert(name.to_string(), (rx_bytes, tx_bytes));
        interfaces.push(NetworkInterfaceTelemetry {
            name: name.to_string(),
            rx_bytes,
            tx_bytes,
            rx_bytes_per_sec,
            tx_bytes_per_sec,
            rx_errors,
            tx_errors,
            rx_drops,
            tx_drops,
        });
    }

    (interfaces, next_bytes)
}

pub fn parse_os_release(raw: &str) -> String {
    let mut pretty = None;
    let mut name = None;
    let mut version_id = None;

    for line in raw.lines() {
        let Some((k, v)) = line.split_once('=') else {
            continue;
        };
        let cleaned = v.trim().trim_matches('"').trim_matches('\'').to_string();
        if cleaned.is_empty() {
            continue;
        }
        match k.trim() {
            "PRETTY_NAME" => pretty = Some(cleaned),
            "NAME" => name = Some(cleaned),
            "VERSION_ID" => version_id = Some(cleaned),
            _ => {}
        }
    }

    if let Some(p) = pretty {
        return p;
    }
    match (name, version_id) {
        (Some(n), Some(v)) => format!("{n} {v}"),
        (Some(n), None) => n,
        _ => "Linux".to_string(),
    }
}

fn friendly_thermal_label(zone_type: &str) -> String {
    match zone_type {
        "x86_pkg_temp" => "CPU Package".to_string(),
        "acpitz" => "ACPI Thermal".to_string(),
        "pch_cannonlake" | "pch_cometlake" | "pch_tigerlake" | "pch_alderlake" => {
            "Chipset PCH".to_string()
        }
        other if other.starts_with("iwlwifi") => "Wi-Fi Adapter".to_string(),
        other if other.contains("nvme") => "NVMe Drive".to_string(),
        other => other.replace(['_', '-'], " "),
    }
}

pub fn read_thermal_zones() -> Vec<ThermalSensorTelemetry> {
    let Ok(entries) = fs::read_dir("/sys/class/thermal") else {
        return Vec::new();
    };

    let mut paths: Vec<_> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with("thermal_zone"))
        })
        .collect();
    paths.sort();

    let mut zones = Vec::new();
    for path in paths {
        let Ok(temp_raw) = fs::read_to_string(path.join("temp")) else {
            continue;
        };
        let Ok(milli_c) = temp_raw.trim().parse::<f64>() else {
            continue;
        };
        let temp_c = milli_c / 1000.0;
        if !temp_c.is_finite() || temp_c <= -50.0 || temp_c >= 150.0 {
            continue;
        }
        let zone_type = fs::read_to_string(path.join("type"))
            .map(|s| s.trim().to_string())
            .unwrap_or_else(|_| {
                path.file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("thermal")
                    .to_string()
            });
        zones.push(ThermalSensorTelemetry {
            label: friendly_thermal_label(&zone_type),
            zone_type,
            temp_c,
        });
    }

    zones
}

fn read_sysfs_f64(path: &Path) -> Option<f64> {
    fs::read_to_string(path)
        .ok()
        .and_then(|s| s.trim().parse::<f64>().ok())
        .filter(|v| v.is_finite())
}

pub fn read_batteries() -> Vec<BatteryTelemetry> {
    let Ok(entries) = fs::read_dir("/sys/class/power_supply") else {
        return Vec::new();
    };

    let mut paths: Vec<_> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with("BAT"))
        })
        .collect();
    paths.sort();

    let mut batteries = Vec::new();
    for path in paths {
        let Some(name) = path.file_name().and_then(|n| n.to_str()).map(str::to_string) else {
            continue;
        };
        let Some(capacity_pct) = read_sysfs_f64(&path.join("capacity")).map(|v| v.clamp(0.0, 100.0))
        else {
            continue;
        };
        let status = read_trimmed(&path.join("status")).unwrap_or_else(|| "Unknown".to_string());

        let power_watts = read_sysfs_f64(&path.join("power_now"))
            .map(|uw| uw / 1_000_000.0)
            .or_else(|| {
                let current_ua = read_sysfs_f64(&path.join("current_now"))?;
                let voltage_uv = read_sysfs_f64(&path.join("voltage_now"))?;
                Some((current_ua / 1_000_000.0) * (voltage_uv / 1_000_000.0))
            })
            .filter(|w| *w >= 0.0 && w.is_finite());

        batteries.push(BatteryTelemetry {
            name,
            status,
            capacity_pct,
            power_watts,
        });
    }

    batteries
}

fn file_size_or_zero(path: &Path) -> u64 {
    fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

pub fn read_database_footprint(data_dir: &Path) -> DatabaseFootprint {
    let main_db_bytes = file_size_or_zero(&data_dir.join("charterm.sqlite"));
    let main_wal_bytes = file_size_or_zero(&data_dir.join("charterm.sqlite-wal"));
    let candle_db_bytes = file_size_or_zero(&data_dir.join("market-history.sqlite"));
    let candle_wal_bytes = file_size_or_zero(&data_dir.join("market-history.sqlite-wal"));
    let total_bytes = main_db_bytes
        .saturating_add(main_wal_bytes)
        .saturating_add(candle_db_bytes)
        .saturating_add(candle_wal_bytes);

    DatabaseFootprint {
        main_db_bytes,
        main_wal_bytes,
        candle_db_bytes,
        candle_wal_bytes,
        total_bytes,
    }
}

pub fn evaluate_host_health(
    cpu: &CpuTelemetry,
    mem: &MemoryTelemetry,
    disks: &[DiskMountTelemetry],
    thermals: &[ThermalSensorTelemetry],
) -> (u8, &'static str, Vec<SystemHealthAlert>) {
    let mut score: i32 = 100;
    let mut alerts = Vec::new();

    if cpu.breakdown.usage_pct >= 90.0 {
        score -= 25;
        alerts.push(SystemHealthAlert {
            severity: "critical",
            code: "CPU_CRITICAL",
            title_en: "Critical CPU saturation".into(),
            title_vi: "CPU quá tải nghiêm trọng".into(),
            detail_en: format!("CPU utilization at {:.1}%", cpu.breakdown.usage_pct),
            detail_vi: format!("Mức sử dụng CPU đạt {:.1}%", cpu.breakdown.usage_pct),
        });
    } else if cpu.breakdown.usage_pct >= 75.0 {
        score -= 12;
        alerts.push(SystemHealthAlert {
            severity: "warning",
            code: "CPU_HIGH",
            title_en: "Elevated CPU utilization".into(),
            title_vi: "CPU đang tải cao".into(),
            detail_en: format!("CPU utilization at {:.1}%", cpu.breakdown.usage_pct),
            detail_vi: format!("Mức sử dụng CPU đạt {:.1}%", cpu.breakdown.usage_pct),
        });
    }

    let core_budget = cpu.logical_cores.max(1) as f64;
    if cpu.load_avg_1m > core_budget * 2.0 {
        score -= 15;
        alerts.push(SystemHealthAlert {
            severity: "critical",
            code: "LOAD_CRITICAL",
            title_en: "Severe run-queue contention".into(),
            title_vi: "Hàng đợi tiến trình quá tải".into(),
            detail_en: format!(
                "1m load {:.2} exceeds 2x logical cores ({})",
                cpu.load_avg_1m, cpu.logical_cores
            ),
            detail_vi: format!(
                "Load 1m {:.2} vượt quá 2x số luồng ({})",
                cpu.load_avg_1m, cpu.logical_cores
            ),
        });
    } else if cpu.load_avg_1m > core_budget * 1.25 {
        score -= 8;
        alerts.push(SystemHealthAlert {
            severity: "warning",
            code: "LOAD_HIGH",
            title_en: "High system load average".into(),
            title_vi: "Tải hệ thống tăng cao".into(),
            detail_en: format!(
                "1m load {:.2} exceeds 1.25x logical cores ({})",
                cpu.load_avg_1m, cpu.logical_cores
            ),
            detail_vi: format!(
                "Load 1m {:.2} vượt 1.25x số luồng ({})",
                cpu.load_avg_1m, cpu.logical_cores
            ),
        });
    }

    if mem.used_pct >= 92.0 {
        score -= 25;
        alerts.push(SystemHealthAlert {
            severity: "critical",
            code: "MEMORY_CRITICAL",
            title_en: "Critical memory pressure".into(),
            title_vi: "RAM sắp cạn kiệt".into(),
            detail_en: format!("Memory used at {:.1}%", mem.used_pct),
            detail_vi: format!("RAM đã dùng {:.1}%", mem.used_pct),
        });
    } else if mem.used_pct >= 80.0 {
        score -= 12;
        alerts.push(SystemHealthAlert {
            severity: "warning",
            code: "MEMORY_HIGH",
            title_en: "High memory consumption".into(),
            title_vi: "RAM sử dụng ở mức cao".into(),
            detail_en: format!("Memory used at {:.1}%", mem.used_pct),
            detail_vi: format!("RAM đã dùng {:.1}%", mem.used_pct),
        });
    }

    if mem.swap_total_bytes > 0 && mem.swap_pct >= 70.0 {
        score -= 10;
        alerts.push(SystemHealthAlert {
            severity: "warning",
            code: "SWAP_HIGH",
            title_en: "Heavy swap activity".into(),
            title_vi: "Swap đang dùng nhiều".into(),
            detail_en: format!("Swap utilization at {:.1}%", mem.swap_pct),
            detail_vi: format!("Mức dùng Swap đạt {:.1}%", mem.swap_pct),
        });
    }

    if let Some(max_disk) = disks
        .iter()
        .max_by(|a, b| a.used_pct.total_cmp(&b.used_pct))
    {
        if max_disk.used_pct >= 93.0 {
            score -= 25;
            alerts.push(SystemHealthAlert {
                severity: "critical",
                code: "DISK_CRITICAL",
                title_en: "Disk capacity critical".into(),
                title_vi: "Ổ đĩa gần đầy".into(),
                detail_en: format!(
                    "Mount {} at {:.1}% capacity",
                    max_disk.mount_point, max_disk.used_pct
                ),
                detail_vi: format!(
                    "Phân vùng {} đã đầy {:.1}%",
                    max_disk.mount_point, max_disk.used_pct
                ),
            });
        } else if max_disk.used_pct >= 85.0 {
            score -= 12;
            alerts.push(SystemHealthAlert {
                severity: "warning",
                code: "DISK_HIGH",
                title_en: "Disk space running low".into(),
                title_vi: "Dung lượng ổ đĩa sắp thấp".into(),
                detail_en: format!(
                    "Mount {} at {:.1}% capacity",
                    max_disk.mount_point, max_disk.used_pct
                ),
                detail_vi: format!(
                    "Phân vùng {} đã dùng {:.1}%",
                    max_disk.mount_point, max_disk.used_pct
                ),
            });
        }
    }

    if let Some(hottest) = thermals
        .iter()
        .max_by(|a, b| a.temp_c.total_cmp(&b.temp_c))
    {
        if hottest.temp_c >= 85.0 {
            score -= 20;
            alerts.push(SystemHealthAlert {
                severity: "critical",
                code: "THERMAL_CRITICAL",
                title_en: "Critical thermal reading".into(),
                title_vi: "Nhiệt độ vượt ngưỡng an toàn".into(),
                detail_en: format!("{} reached {:.1}°C", hottest.label, hottest.temp_c),
                detail_vi: format!("{} đạt {:.1}°C", hottest.label, hottest.temp_c),
            });
        } else if hottest.temp_c >= 75.0 {
            score -= 10;
            alerts.push(SystemHealthAlert {
                severity: "warning",
                code: "THERMAL_HIGH",
                title_en: "Elevated device temperature".into(),
                title_vi: "Nhiệt độ thiết bị tăng cao".into(),
                detail_en: format!("{} at {:.1}°C", hottest.label, hottest.temp_c),
                detail_vi: format!("{} đang ở {:.1}°C", hottest.label, hottest.temp_c),
            });
        }
    }

    let clamped = score.clamp(0, 100) as u8;
    let has_critical = alerts.iter().any(|a| a.severity == "critical");
    let has_warning = alerts.iter().any(|a| a.severity == "warning");

    let status = if clamped < 55 || has_critical {
        "critical"
    } else if clamped < 80 || has_warning {
        "degraded"
    } else {
        "healthy"
    };

    (clamped, status, alerts)
}

fn read_trimmed(path: impl AsRef<Path>) -> Option<String> {
    fs::read_to_string(path)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn read_hostname() -> String {
    read_trimmed("/proc/sys/kernel/hostname")
        .or_else(|| read_trimmed("/etc/hostname"))
        .or_else(|| {
            std::env::var("HOSTNAME")
                .ok()
                .filter(|s| !s.trim().is_empty())
        })
        .unwrap_or_else(|| "localhost".to_string())
}

fn read_kernel_version() -> String {
    read_trimmed("/proc/sys/kernel/osrelease")
        .or_else(|| {
            Command::new("uname")
                .arg("-r")
                .output()
                .ok()
                .filter(|o| o.status.success())
                .and_then(|o| String::from_utf8(o.stdout).ok())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        })
        .unwrap_or_else(|| "unknown".to_string())
}

fn read_system_uptime_secs() -> u64 {
    read_trimmed("/proc/uptime")
        .and_then(|raw| {
            raw.split_whitespace()
                .next()
                .and_then(|s| s.parse::<f64>().ok())
        })
        .filter(|v| v.is_finite() && *v >= 0.0)
        .map(|v| v as u64)
        .unwrap_or(0)
}

fn read_load_avg() -> (f64, f64, f64) {
    let Some(raw) = read_trimmed("/proc/loadavg") else {
        return (0.0, 0.0, 0.0);
    };
    let mut vals = raw
        .split_whitespace()
        .take(3)
        .filter_map(|s| s.parse::<f64>().ok());
    (
        vals.next().unwrap_or(0.0),
        vals.next().unwrap_or(0.0),
        vals.next().unwrap_or(0.0),
    )
}

fn read_cpu_metadata(logical_cores_hint: usize) -> (String, usize, Option<f64>) {
    let mut model = None;
    let mut freq_sum = 0.0_f64;
    let mut freq_count = 0_usize;
    let mut physical_pairs = HashSet::new();
    let mut current_phys_id: Option<String> = None;
    let mut cpu_cores_fallback: Option<usize> = None;

    if let Ok(raw) = fs::read_to_string("/proc/cpuinfo") {
        for line in raw.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                current_phys_id = None;
                continue;
            }
            let Some((k, v)) = trimmed.split_once(':') else {
                continue;
            };
            let key = k.trim();
            let val = v.trim();
            match key {
                "model name" | "Hardware" | "Processor" | "Model" if model.is_none() => {
                    if !val.is_empty() {
                        model = Some(val.to_string());
                    }
                }
                "cpu MHz" => {
                    if let Ok(mhz) = val.parse::<f64>() {
                        if mhz > 0.0 && mhz.is_finite() {
                            freq_sum += mhz;
                            freq_count += 1;
                        }
                    }
                }
                "physical id" => {
                    current_phys_id = Some(val.to_string());
                }
                "core id" => {
                    let phys = current_phys_id.clone().unwrap_or_else(|| "0".to_string());
                    physical_pairs.insert((phys, val.to_string()));
                }
                "cpu cores" if cpu_cores_fallback.is_none() => {
                    cpu_cores_fallback = val.parse::<usize>().ok().filter(|&n| n > 0);
                }
                _ => {}
            }
        }
    }

    let freq_mhz = if freq_count > 0 {
        Some(freq_sum / freq_count as f64)
    } else {
        read_sysfs_f64(Path::new(
            "/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq",
        ))
        .map(|khz| khz / 1000.0)
    };

    let physical_cores = if !physical_pairs.is_empty() {
        physical_pairs.len()
    } else {
        cpu_cores_fallback.unwrap_or(logical_cores_hint).max(1)
    };

    (
        model.unwrap_or_else(|| format!("{} CPU", std::env::consts::ARCH)),
        physical_cores,
        freq_mhz,
    )
}

pub fn collect_host_snapshot(
    prev: Option<&SystemPrevSample>,
    server_uptime_secs: u64,
    data_dir: &Path,
) -> (SystemHostSnapshot, SystemPrevSample) {
    let now = Instant::now();

    let stat_raw = fs::read_to_string("/proc/stat").unwrap_or_default();
    let (curr_total, curr_cores) = parse_proc_stat(&stat_raw);
    let logical_cores = curr_cores.len().max(
        std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(1),
    );
    let (model, physical_cores, freq_mhz) = read_cpu_metadata(logical_cores);
    let (load_avg_1m, load_avg_5m, load_avg_15m) = read_load_avg();

    let (breakdown, per_core_pct) = if let Some(prev_sample) = prev {
        let bd = compute_cpu_breakdown(prev_sample.cpu_total, curr_total);
        let cores = curr_cores
            .iter()
            .enumerate()
            .map(|(i, curr_core)| {
                prev_sample
                    .per_core
                    .get(i)
                    .map(|prev_core| compute_core_pct(*prev_core, *curr_core))
                    .unwrap_or(0.0)
            })
            .collect();
        (bd, cores)
    } else {
        (
            CpuUsageBreakdown {
                usage_pct: 0.0,
                user_pct: 0.0,
                system_pct: 0.0,
                iowait_pct: 0.0,
                idle_pct: 0.0,
            },
            vec![0.0; curr_cores.len()],
        )
    };

    let cpu = CpuTelemetry {
        model,
        physical_cores,
        logical_cores,
        freq_mhz,
        load_avg_1m,
        load_avg_5m,
        load_avg_15m,
        breakdown,
        per_core_pct,
    };

    let mem_raw = fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let memory = parse_proc_meminfo(&mem_raw);

    let df_raw = Command::new("df")
        .arg("-kP")
        .output()
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .unwrap_or_default();
    let disks = parse_df_posix(&df_raw);

    let databases = read_database_footprint(data_dir);
    let thermals = read_thermal_zones();
    let batteries = read_batteries();

    let net_raw = fs::read_to_string("/proc/net/dev").unwrap_or_default();
    let elapsed_secs = prev
        .map(|p| now.duration_since(p.captured_at).as_secs_f64())
        .filter(|&e| e > 0.0);
    let (network, net_bytes) = parse_proc_net_dev(
        &net_raw,
        prev.and_then(|p| elapsed_secs.map(|e| (&p.net_bytes, e))),
    );

    let (score, status, alerts) = evaluate_host_health(&cpu, &memory, &disks, &thermals);

    let os_name = fs::read_to_string("/etc/os-release")
        .map(|raw| parse_os_release(&raw))
        .unwrap_or_else(|_| std::env::consts::OS.to_string());

    let host = HostIdentity {
        hostname: read_hostname(),
        os_name,
        os_platform: std::env::consts::OS,
        kernel_version: read_kernel_version(),
        arch: std::env::consts::ARCH,
        system_uptime_secs: read_system_uptime_secs(),
        server_uptime_secs,
    };

    let snapshot = SystemHostSnapshot {
        host,
        cpu,
        memory,
        disks,
        databases,
        thermals,
        batteries,
        network,
        score,
        status,
        alerts,
    };

    let next_prev = SystemPrevSample {
        captured_at: now,
        cpu_total: curr_total,
        per_core: curr_cores,
        net_bytes,
    };

    (snapshot, next_prev)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_proc_stat_and_delta_math() {
        let sample_a = "cpu  1000 0 200 8800 50 0 10 0 0 0\ncpu0 500 0 100 4400 25 0 5 0 0 0\ncpu1 500 0 100 4400 25 0 5 0 0 0\n";
        let sample_b = "cpu  1200 0 250 9450 100 0 10 0 0 0\ncpu0 650 0 125 4675 50 0 5 0 0 0\ncpu1 550 0 125 4775 50 0 5 0 0 0\n";

        let (tot_a, cores_a) = parse_proc_stat(sample_a);
        let (tot_b, cores_b) = parse_proc_stat(sample_b);
        assert_eq!(cores_a.len(), 2);
        assert_eq!(cores_b.len(), 2);

        let bd = compute_cpu_breakdown(tot_a, tot_b);
        // Delta total = 11010 - 10060 = 950; active = 250 -> 26.32%, iowait = 50 -> 5.26%
        assert!((bd.usage_pct - 26.315).abs() < 0.2, "got {}", bd.usage_pct);
        assert!((bd.iowait_pct - 5.263).abs() < 0.2, "got {}", bd.iowait_pct);

        // Zero-delta guard must return zeros without NaN
        let zero = compute_cpu_breakdown(tot_a, tot_a);
        assert_eq!(zero.usage_pct, 0.0);
        assert!(zero.idle_pct.is_finite());
    }

    #[test]
    fn test_parse_proc_meminfo_and_fallback() {
        let raw = "\
MemTotal:       16384000 kB
MemFree:         2000000 kB
MemAvailable:    8192000 kB
Buffers:          500000 kB
Cached:          5500000 kB
SwapTotal:       4096000 kB
SwapFree:        3072000 kB
";
        let mem = parse_proc_meminfo(raw);
        assert_eq!(mem.total_bytes, 16_384_000 * 1024);
        assert_eq!(mem.available_bytes, 8_192_000 * 1024);
        assert!((mem.used_pct - 50.0).abs() < 0.1);
        assert!((mem.swap_pct - 25.0).abs() < 0.1);

        let no_avail = "\
MemTotal:       1000000 kB
MemFree:         100000 kB
Buffers:         100000 kB
Cached:          300000 kB
";
        let mem2 = parse_proc_meminfo(no_avail);
        assert_eq!(mem2.available_bytes, 500_000 * 1024);
        assert!((mem2.used_pct - 50.0).abs() < 0.1);
    }

    #[test]
    fn test_parse_df_posix_handles_wrapped_devices() {
        let raw = "\
Filesystem     1024-blocks      Used Available Capacity Mounted on
/dev/nvme0n1p2   487312340 243656170 218800000      53% /
/dev/mapper/very-long-volume-group-name
                 100000000  80000000  20000000      80% /home
tmpfs              8192000      1024   8190976       1% /dev/shm
";
        let disks = parse_df_posix(raw);
        assert_eq!(disks.len(), 2);
        assert_eq!(disks[0].mount_point, "/");
        assert_eq!(disks[1].mount_point, "/home");
        assert_eq!(disks[1].used_pct, 80.0);
    }

    #[test]
    fn test_parse_proc_net_dev_rates() {
        let raw = "\
Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo: 10000 10 0 0 0 0 0 0 10000 10 0 0 0 0 0 0
  eth0: 5000000 4000 1 2 0 0 0 0 2500000 2000 0 1 0 0 0 0
";
        let mut prev = HashMap::new();
        prev.insert("eth0".to_string(), (3_000_000_u64, 1_500_000_u64));
        let (ifaces, _next) = parse_proc_net_dev(raw, Some((&prev, 2.0)));
        assert_eq!(ifaces.len(), 1);
        assert_eq!(ifaces[0].name, "eth0");
        assert!((ifaces[0].rx_bytes_per_sec - 1_000_000.0).abs() < 0.1);
        assert!((ifaces[0].tx_bytes_per_sec - 500_000.0).abs() < 0.1);
        assert_eq!(ifaces[0].rx_errors, 1);
        assert_eq!(ifaces[0].rx_drops, 2);
    }

    #[test]
    fn test_evaluate_host_health_degraded_and_critical() {
        let cpu = CpuTelemetry {
            model: "Test".into(),
            physical_cores: 4,
            logical_cores: 8,
            freq_mhz: Some(3600.0),
            load_avg_1m: 14.0,
            load_avg_5m: 10.0,
            load_avg_15m: 8.0,
            breakdown: CpuUsageBreakdown {
                usage_pct: 92.0,
                user_pct: 80.0,
                system_pct: 12.0,
                iowait_pct: 0.0,
                idle_pct: 8.0,
            },
            per_core_pct: vec![92.0; 8],
        };
        let mem = MemoryTelemetry {
            total_bytes: 16_000_000_000,
            used_bytes: 14_800_000_000,
            available_bytes: 1_200_000_000,
            cached_bytes: 0,
            buffers_bytes: 0,
            used_pct: 92.5,
            swap_total_bytes: 4_000_000_000,
            swap_used_bytes: 3_200_000_000,
            swap_pct: 80.0,
        };
        let disks = vec![DiskMountTelemetry {
            device: "/dev/sda1".into(),
            mount_point: "/".into(),
            total_bytes: 100_000_000_000,
            used_bytes: 94_000_000_000,
            available_bytes: 6_000_000_000,
            used_pct: 94.0,
        }];
        let thermals = vec![ThermalSensorTelemetry {
            label: "Package".into(),
            zone_type: "x86_pkg_temp".into(),
            temp_c: 88.0,
        }];
        let (score, status, alerts) = evaluate_host_health(&cpu, &mem, &disks, &thermals);
        assert_eq!(status, "critical");
        assert!(score < 60, "expected low score, got {score}");
        assert!(alerts.len() >= 3);
    }

    #[test]
    fn test_parse_os_release_and_health_tiers() {
        assert_eq!(
            parse_os_release("PRETTY_NAME=\"Ubuntu 24.04.1 LTS\"\nNAME=\"Ubuntu\"\n"),
            "Ubuntu 24.04.1 LTS"
        );
        assert_eq!(
            parse_os_release("NAME=\"Alpine Linux\"\nVERSION_ID=3.20\n"),
            "Alpine Linux 3.20"
        );

        let healthy_cpu = CpuTelemetry {
            model: "Test".into(),
            physical_cores: 4,
            logical_cores: 8,
            freq_mhz: Some(3600.0),
            load_avg_1m: 1.5,
            load_avg_5m: 1.2,
            load_avg_15m: 1.0,
            breakdown: CpuUsageBreakdown {
                usage_pct: 20.0,
                user_pct: 15.0,
                system_pct: 5.0,
                iowait_pct: 0.0,
                idle_pct: 80.0,
            },
            per_core_pct: vec![20.0; 8],
        };
        let healthy_mem = MemoryTelemetry {
            total_bytes: 16_000_000_000,
            used_bytes: 4_000_000_000,
            available_bytes: 12_000_000_000,
            cached_bytes: 0,
            buffers_bytes: 0,
            used_pct: 25.0,
            swap_total_bytes: 4_000_000_000,
            swap_used_bytes: 0,
            swap_pct: 0.0,
        };
        let (score_ok, status_ok, alerts_ok) =
            evaluate_host_health(&healthy_cpu, &healthy_mem, &[], &[]);
        assert_eq!(score_ok, 100);
        assert_eq!(status_ok, "healthy");
        assert!(alerts_ok.is_empty());

        let mut degraded_cpu = healthy_cpu;
        degraded_cpu.breakdown.usage_pct = 80.0;
        let (score_warn, status_warn, alerts_warn) =
            evaluate_host_health(&degraded_cpu, &healthy_mem, &[], &[]);
        assert_eq!(score_warn, 88);
        assert_eq!(status_warn, "degraded");
        assert_eq!(alerts_warn.len(), 1);
        assert_eq!(alerts_warn[0].code, "CPU_HIGH");
    }

    #[test]
    fn test_collect_host_snapshot_and_database_footprint() {
        let dir = std::env::temp_dir().join(format!("charterm-sys-test-{}", std::process::id()));
        let _ = fs::create_dir_all(&dir);
        fs::write(dir.join("charterm.sqlite"), vec![1_u8; 128]).unwrap();
        fs::write(dir.join("market-history.sqlite-wal"), vec![2_u8; 64]).unwrap();

        let footprint = read_database_footprint(&dir);
        assert_eq!(footprint.main_db_bytes, 128);
        assert_eq!(footprint.main_wal_bytes, 0);
        assert_eq!(footprint.candle_db_bytes, 0);
        assert_eq!(footprint.candle_wal_bytes, 64);
        assert_eq!(footprint.total_bytes, 192);

        let (snap1, prev) = collect_host_snapshot(None, 42, &dir);
        assert_eq!(snap1.host.server_uptime_secs, 42);
        assert_eq!(snap1.databases.total_bytes, 192);
        assert!(snap1.cpu.logical_cores >= 1);

        let (snap2, _prev2) = collect_host_snapshot(Some(&prev), 43, &dir);
        assert_eq!(snap2.host.server_uptime_secs, 43);

        let _ = fs::remove_dir_all(&dir);
    }
}
