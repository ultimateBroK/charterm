"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import type { FC } from "react";

export const MarkdownEmbeddedBlock: FC<{
  code: string;
  components: Components;
}> = ({ code, components }) => {
  return (
    <div className="aui-md-embedded-block my-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={components}
      >
        {code}
      </ReactMarkdown>
    </div>
  );
};
