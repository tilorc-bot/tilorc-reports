# Where the rules come from

A contributor edits the source rules and runs
[`bin/ask_update.py`](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/bin/ask_update.py#L142)
from the repository root. The generated Python files are checked in.
Ordinary queries read the tables without running the compiler.

```mermaid
flowchart TD
    N["rules/numbers.py<br/>Scalar rules"] --> C
    M["rules/matrices.py<br/>Matrix rules"] --> C
    U["Outside · bin/ask_update.py"] -->|Run generation| C["rules/compiler.py"]
    C -->|Write| NG["rules/numbers_generated.py"]
    C -->|Write| MG["rules/matrices_generated.py"]
    NG -->|Load at runtime| R["rules/reading.py"]
    MG -->|Load at runtime| R
    R -->|Facts and rules by kind| S["rules/search.py"]
    classDef added fill:#e1f6ee,stroke:#248468,color:#104d3c
    classDef outside fill:#fff3dc,stroke:#b57821,color:#70440c
    class N,M,C,NG,MG,R,S added
    class U outside
```

[Browse the file-by-file import graph](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/dependencies#graph)
to see exact import statements, including dependencies that stay the same
when evaluation changes.
