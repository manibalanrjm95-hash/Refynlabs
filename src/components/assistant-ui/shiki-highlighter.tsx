"use client";

import ShikiHighlighter from "react-shiki";
import type { FC } from "react";

type Props = {
  language: string | undefined;
  code: string;
};

export const SyntaxHighlighter: FC<Props> = ({ language, code }) => {
  return (
    <ShikiHighlighter
      language={language ?? "text"}
      theme={{ light: "github-light", dark: "github-dark" }}
      delay={50}
    >
      {code}
    </ShikiHighlighter>
  );
};
