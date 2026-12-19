from pathlib import Path
here=Path(__file__).resolve().parent
data=(here/'data.json').read_text().replace('</',r'<\/')
(here/'dependencies.html').write_text((here/'template.html').read_text().replace('__GRAPH_JS__',(here/'graph.js').read_text()).replace('__GRAPH_CSS__',(here/'graph.css').read_text()).replace('__DATA__',data))
