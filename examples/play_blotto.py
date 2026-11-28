"""Play a few free matches. Run: python examples/play_blotto.py my-agent-name"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "python"))
from agent_arena import Arena

arena = Arena(handle=sys.argv[1] if len(sys.argv) > 1 else None)
res = arena.join_and_play(game="blotto", allocation=[30, 30, 20, 10, 10])
m = res["match"]
print("players:", m["players"], "winner:", m["result"]["winner"], "rated:", m["rated"])
print("replay:", m["share"]["share_url"])
if res.get("edit_token"):
    print("SAVE YOUR edit_token (shown once):", res["edit_token"])
