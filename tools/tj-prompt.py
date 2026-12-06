"""One prompt from a master template, using dynamicprompts (MIT, adieyal/dynamicprompts, installed in pylibs-prompts).
Reads the template on stdin, prints JSON. Only {a|b|c} variants and weights are used; nothing is fetched."""
import json
import sys

sys.path.append(sys.argv[1])
from dynamicprompts.generators import RandomPromptGenerator  # noqa: E402

template = sys.stdin.read()[:6000]
try:
    print(json.dumps({"ok": True, "prompt": RandomPromptGenerator().generate(template, num_images=1)[0]}))
except Exception as e:  # a bracket left open, mostly
    print(json.dumps({"ok": False, "error": "check the brackets in this template: " + str(e)[:160]}))
