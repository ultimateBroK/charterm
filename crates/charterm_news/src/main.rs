fn main() {
    let args: Vec<String> = std::env::args().collect();
    let opts = match charterm_news::parse_args_from(&args) {
        Ok(o) => o,
        Err(e) => {
            eprintln!("charterm_news argument error: {}\n{}", e, charterm_news::USAGE);
            std::process::exit(2);
        }
    };
    if opts.show_help {
        println!("{}", charterm_news::USAGE);
        return;
    }
    match charterm_news::run_news(opts) {
        Ok(res) => match serde_json::to_string_pretty(&res) {
            Ok(json) => println!("{}", json),
            Err(e) => {
                eprintln!("charterm_news serialization error: {}", e);
                std::process::exit(1);
            }
        },
        Err(e) => {
            eprintln!("charterm_news error: {}", e);
            std::process::exit(1);
        }
    }
}
