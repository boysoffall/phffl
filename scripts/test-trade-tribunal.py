"""Regression checks for the Tribunal's evidence and consensus rules."""
import collections
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("tribunal", pathlib.Path(__file__).with_name("trade-tribunal.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
Tribunal, date = module.Tribunal, module.date

class TribunalRules(unittest.TestCase):
    def setUp(self):
        self.t = object.__new__(Tribunal)
        self.t.drafts = {}
        self.t.verified_resets = set()
        self.t.rookie_draft_dates = collections.defaultdict(list)
        self.start = date("2024-04-01T00:00:00Z")
        self.end = date("2026-04-01T00:00:00Z")
        self.k = ("pick", "2026", 1, "A")

    def test_future_pick_and_verified_late_selection(self):
        self.assertIsNotNone(self.t.unrealized_reason(("pick", "2027", 1, "A"), self.start, self.end))
        self.t.drafts[self.k] = {"at": "2026-08-01T00:00:00Z"}
        self.assertIsNotNone(self.t.unrealized_reason(self.k, self.start, self.end))
        self.t.drafts[self.k]["at"] = "2026-03-01T00:00:00Z"
        self.assertIsNone(self.t.unrealized_reason(self.k, self.start, self.end))

    def test_reset_is_evidence_not_assumption(self):
        self.assertIsNone(self.t.unrealized_reason(self.k, self.start, self.end))
        reset = date("2026-05-30T00:00:00Z")
        self.t.verified_resets.add(reset)
        self.assertIsNotNone(self.t.unrealized_reason(self.k, self.start, self.end))
        self.assertIsNone(self.t.unrealized_reason(self.k, reset, date("2028-05-30T00:00:00Z")))
        self.t.rookie_draft_dates[2026].append(date("2026-03-01T00:00:00Z"))
        self.assertIsNone(self.t.unrealized_reason(self.k, self.start, self.end))

    def build_case(self, weighted, equal, flags=None, asof=None):
        self.t.trades = [{"id":"test","date":"2024-04-01T00:00:00Z","year":2024,"owners":["A","B"],"adds":[],"picks":[]}]
        self.t.boundaries = []
        self.t.asof = asof or self.end
        self.t.release_years = self.t.missing_years = set()
        def side(_, owner, model, end):
            i = ["A","B"].index(owner)
            return {"owner":owner,"value":(weighted if model=="weighted" else equal)[i],"flags":flags or [],"uncertain":[]}
        self.t.side = side
        return self.t.build()["deals"][0]

    def test_same_winner_different_margin_is_conservative(self):
        for weighted,equal in [([80,20],[58,42]),([58,42],[80,20])]:
            # Scale above the absolute minimum-gap threshold.
            r = self.build_case([v*2 for v in weighted],[v*2 for v in equal])
            self.assertEqual(r["status"],"Estimated")
            self.assertEqual(r["grade"]["winner"],"A")
            self.assertEqual(r["grade"]["label"],"Close win")
            self.assertTrue(r["marginSensitive"])

    def test_model_disagreement_or_missing_evidence_still_blocks_grade(self):
        for equal in ([20,80],[50,50]):
            r = self.build_case([80,20],equal)
            self.assertEqual(r["status"],"Model-sensitive")
            self.assertFalse(r["official"])
        r = self.build_case([80,20],[80,20],["Draft ownership mismatch"])
        self.assertEqual(r["status"],"Incomplete")
        self.assertFalse(r["official"])

    def test_maturity_and_agreement(self):
        r = self.build_case([80,20],[80,20],asof=self.start)
        self.assertEqual(r["status"],"Not mature")
        r = self.build_case([50,50],[51,49])
        self.assertTrue(r["official"])
        self.assertEqual(r["grade"]["label"],"Draw")

if __name__ == "__main__":
    unittest.main()
