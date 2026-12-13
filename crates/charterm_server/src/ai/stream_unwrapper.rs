#[derive(Debug, Default)]
pub struct MarkdownStreamUnwrapper {
    started: bool,
    buffer: String,
}

fn strip_leading_fence(s: &str) -> &str {
    if !s.starts_with("```") {
        return s;
    }
    let Some(nl_idx) = s.find('\n') else {
        return s;
    };
    let header = s[3..nl_idx].trim_end_matches('\r');
    if header.is_empty()
        || header.eq_ignore_ascii_case("markdown")
        || header.eq_ignore_ascii_case("md")
    {
        &s[nl_idx + 1..]
    } else {
        s
    }
}

impl MarkdownStreamUnwrapper {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn push(&mut self, chunk: &str) -> Option<String> {
        if chunk.is_empty() {
            return None;
        }
        if self.started {
            return Some(chunk.to_string());
        }

        self.buffer.push_str(chunk);

        if !self.buffer.starts_with('`') {
            self.started = true;
            return Some(std::mem::take(&mut self.buffer));
        }

        if self.buffer.contains('\n') {
            self.started = true;
            let stripped = strip_leading_fence(&self.buffer).to_string();
            self.buffer.clear();
            return (!stripped.is_empty()).then_some(stripped);
        }

        if self.buffer.len() > 25 {
            self.started = true;
            return Some(std::mem::take(&mut self.buffer));
        }

        None
    }

    pub fn finish(&mut self) -> Option<String> {
        if self.buffer.is_empty() {
            return None;
        }
        self.started = true;
        let stripped = strip_leading_fence(&self.buffer).to_string();
        self.buffer.clear();
        (!stripped.is_empty()).then_some(stripped)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unwraps_split_markdown_fence_and_preserves_inline_backticks() {
        let mut u1 = MarkdownStreamUnwrapper::new();
        let mut out1 = String::new();
        for ch in ["``", "`markdown\n", "Hello ", "world"] {
            if let Some(s) = u1.push(ch) {
                out1.push_str(&s);
            }
        }
        if let Some(s) = u1.finish() {
            out1.push_str(&s);
        }
        assert_eq!(out1, "Hello world");

        let mut u2 = MarkdownStreamUnwrapper::new();
        let mut out2 = String::new();
        for ch in ["`", "inline`"] {
            if let Some(s) = u2.push(ch) {
                out2.push_str(&s);
            }
        }
        if let Some(s) = u2.finish() {
            out2.push_str(&s);
        }
        assert_eq!(out2, "`inline`");
    }
}
