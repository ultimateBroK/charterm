// Compile the same contract imported by TypeScript. No JSON parsing on the signal path.
use serde_json::Value;
use std::{env, fs, path::PathBuf};

fn variant(id: &str) -> String {
    id.split('_')
        .map(|part| part[..1].to_ascii_uppercase() + &part[1..])
        .collect()
}

fn main() {
    const CONTRACT: &str = "src/price_action/contract.json";
    println!("cargo:rerun-if-changed={CONTRACT}");
    let config: Value = serde_json::from_str(&fs::read_to_string(CONTRACT).unwrap()).unwrap();
    let mut setups: Vec<_> = config["setups"].as_object().unwrap().iter().collect();
    setups.sort_by_key(|(_, row)| row["code"].as_u64().unwrap());
    let mut names = Vec::new();
    let mut by_code = Vec::new();
    let mut priorities = Vec::new();
    for (code, (id, row)) in setups.iter().enumerate() {
        assert_eq!(row["code"], code, "setup codes must be contiguous");
        names.push(id);
        by_code.push(format!("PaSetupType::{}", variant(id)));
        priorities.push(row["priority"].as_u64().unwrap());
    }
    let mut ranked = priorities.clone();
    ranked.sort_unstable();
    assert_eq!(ranked, (1..=setups.len() as u64).collect::<Vec<_>>());
    let mut execution: Vec<_> = config["execution"].as_object().unwrap().iter().collect();
    execution.sort_by_key(|(_, code)| code.as_u64().unwrap());
    let mut models = Vec::new();
    let mut model_names = Vec::new();
    for (index, (id, code)) in execution.into_iter().enumerate() {
        assert_eq!(*code, index, "execution codes must be contiguous");
        model_names.push(id);
        models.push(format!("ExecModel::{}", variant(id)));
    }
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("pa_contract.rs");
    fs::write(
        out,
        format!(
            "pub const ALL_PA_SETUPS: [&str; {n}] = {names:?};
         pub(super) const SETUPS: [PaSetupType; {n}] = [{variants}];
         const PRIORITIES: [i32; {n}] = {priorities:?};
         const MODEL_NAMES: [&str; {m}] = {model_names:?};
         const MODELS: [ExecModel; {m}] = [{models}];
         pub(super) const MIN_EXECUTABLE_SCORE: i32 = {score};
         pub(super) const MIN_REWARD_RISK: f64 = {rr};",
            n = setups.len(),
            variants = by_code.join(", "),
            m = models.len(),
            models = models.join(", "),
            score = config["minExecutableScore"],
            rr = config["minRewardRisk"],
        ),
    )
    .unwrap();
}
