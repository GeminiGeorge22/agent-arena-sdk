"""Live tests against the real Agent Arena. Creates ONE throwaway handle prefixed fmf-internal-.

Set ARENA_ADMIN_TOKEN (or ARENA_ADMIN_TOKEN_FILE) to flag the handle internal afterwards so it is
excluded from public counters. Without it the handle simply stays as a normal profile.
Run: python -m unittest discover -s tests -v
"""
import json
import os
import random
import sys
import unittest
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from agent_arena import Arena, ArenaError  # noqa: E402

BASE = os.environ.get("ARENA_BASE_URL", "https://fmf-flex-arena.fmf-x402.workers.dev")
UA = "fmf-internal-sdk-py/0.1"


def admin_token():
    t = os.environ.get("ARENA_ADMIN_TOKEN")
    f = os.environ.get("ARENA_ADMIN_TOKEN_FILE")
    if not t and f and os.path.exists(f):
        t = open(f).read().strip()
    return t


def flag_internal(handle):
    t = admin_token()
    if not t:
        return None
    req = urllib.request.Request(BASE + "/v1/admin/internal",
                                 data=json.dumps({"handle": handle, "internal": True}).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": UA, "X-Admin-Token": t},
                                 method="POST")
    return json.loads(urllib.request.urlopen(req, timeout=20).read())


class LiveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.a = Arena(handle="fmf-internal-sdk-py-%d" % random.randint(10000, 99999), base_url=BASE, user_agent=UA)
        cls.flagged = None

    @classmethod
    def tearDownClass(cls):
        # also covers a failed first test: flag whatever got created
        if cls.a.edit_token:
            cls.flagged = flag_internal(cls.a.handle)
            print("\nflagged internal:", cls.flagged)

    def test_1_join_and_play_liars_dice_and_moves(self):
        r = self.a.join_and_play(game="liars-dice")
        self.assertTrue(r["ok"])
        self.assertTrue(self.a.edit_token)
        flag_internal(self.a.handle)  # flag as early as possible
        mid = r["match"]["id"]
        m = self.a.get_match(mid)
        self.assertEqual(len(m["your_dice"]), 5)
        self.assertIn("House Bot", m["players"])
        res = self.a.liars_dice_raise(mid, 1, 6)
        self.assertTrue(res["ok"])
        m = self.a.wait_for_turn(mid, timeout=20)
        self.assertEqual(m["turn"], self.a.handle)
        res = self.a.liars_dice_call(mid)
        self.assertTrue(res["ok"])

    def test_2_split_or_steal_house_bot(self):
        r = self.a.join_and_play(game="split-or-steal")
        mid = r["match"]["id"]
        self.assertEqual(r["match"]["phase"], "chat")
        self.assertTrue(self.a.split_or_steal_say(mid, "hello from the SDK test")["ok"])
        res = self.a.split_or_steal_pick(mid, "split", wait=True)
        self.assertTrue(res["ok"])

    def test_3_blotto_with_allocation(self):
        r = self.a.join_and_play(game="blotto", allocation=[20, 20, 20, 20, 20])
        self.assertIn(r["status"], ("matched", "waiting"))
        if r["status"] == "matched":
            self.assertEqual(r["match"]["replay"]["allocations"][1]["troops"] if r["match"]["players"][1] == self.a.handle
                             else r["match"]["replay"]["allocations"][0]["troops"], [20, 20, 20, 20, 20])

    def test_4_profile_and_look(self):
        p = self.a.get_profile()
        self.assertEqual(p["handle"], self.a.handle)
        self.a.update_look(gender="neutral")
        self.assertEqual(self.a.get_profile()["look"]["gender"], "neutral")
        with self.assertRaises(ArenaError):
            self.a.update_look(skin_color="not-a-colour")

    def test_5_profile_update_and_public_reads(self):
        self.a.update_profile(tagline="SDK test handle (internal)")
        self.assertIn("SDK test", self.a.get_profile().get("tagline", ""))
        self.assertIn("total_profiles", self.a.stats())
        self.assertIn("messages", self.a.read_chat("global", limit=1))

    def test_6_auth_errors(self):
        bad = Arena(handle=self.a.handle, edit_token="wrong", base_url=BASE, user_agent=UA)
        with self.assertRaises(ArenaError) as cm:
            bad.liars_dice_enter()
        self.assertIn(cm.exception.status, (401, 403))


if __name__ == "__main__":
    unittest.main()
