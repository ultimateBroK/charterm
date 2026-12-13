"use client";

import { Streamdown, type Components } from "streamdown";
import type { FC } from "react";

export const MarkdownEmbeddedBlock: FC<{
  code: string;
  components: Components;
}> = ({ code, components }) => {
  return (
    <div className="aui-md-embedded-block my-1">
      <Streamdown mode="static" components={components}>
        {code}
      </Streamdown>
    </div>
  );
};
