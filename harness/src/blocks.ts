// Decisions written in the code as `// Decision <id>:` comment blocks (the comments and comments-home arms).

/** Arms whose decisions sit in the code as `// Decision <id>:` blocks (see render-comments.ts and render-comments-home.ts). */
export const CODE_BLOCK_ARMS = /^(comments|comments-home|kibi-nohooks-blocks)$/;

/** The comment blocks that start with `// Decision <id>:` in a source file. */
export function decisionBlocks(src: string): string[] {
  const out: string[] = [];
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\/\/ Decision \S+:/.test(lines[i])) continue;
    const block = [lines[i]];
    while (i + 1 < lines.length && /^\s*\/\//.test(lines[i + 1]) && !/^\s*\/\/ Decision \S+:/.test(lines[i + 1])) block.push(lines[++i]);
    out.push(block.join('\n'));
  }
  return out;
}
