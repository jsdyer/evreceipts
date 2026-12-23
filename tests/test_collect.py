from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from collect import requests


class ImportTests(unittest.TestCase):
    def test_recipient_not_dealer(self):
        raw = (b'Incentive Request Date,Recipient Province/Territory,Purchase or Lease,'
               b'Vehicle Make and Model,"Battery, Plug in Hybrid, or Fuel Cell EV",'
               b'Eligible Incentive Amount (dollars),Dealership Province/Territory\n'
               b'2027-02-07,BC,Lease,X,BEV,"$2,500",Alberta\n')
        item = dict(start="2027-02-07", end="2027-02-07", count=1)
        self.assertEqual(requests(raw, item), [["BC", "Lease", "X", "BEV", "2027-02", 2500, [2]]])
        for v in [raw.replace(b'Lease,X', b'Unknown,X'), raw.replace(b'BC,', b','), raw[:-24]]:
            with self.assertRaises(ValueError):
                requests(v, item)
