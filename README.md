# sparity-cli

`sparity-cli` parses newline-delimited stream events into structured records. Each line is a JSON object with `event` (or `type`), optional `id` and `seq`, and a `data` payload.

```sh
node --experimental-strip-types src/cli.ts stream.log --event delta --summary
```

Without `--summary`, the CLI writes one JSON record per matching event.

`--strict` stops on malformed lines; otherwise malformed lines are counted in the summary. The parser uses only Node built-ins.
