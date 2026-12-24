import unittest
from scripts import refresh as r

def report():
    fields=['Imports of electric vehicles from China','Period start: March 1, 2026 / Period end: February 28, 2027',
            'Report updated on 2026-05-04 16:00:00 ET','Maximum Quota','Utilized Quota','Remaining Quota','EVs-China',
            '49,000','5','48,995','1st Period: March 1, 2026 to August 31, 2026','March','April','May',
            'June','July','August','Total','Total','0','2','3','0','0','0','5']
    return ''.join('<td>'+v+'</td>' for v in fields).encode()


class TestRefresh(unittest.TestCase):
    def test_year_in_progress(self):
        p=r.quota(report())
        self.assertEqual(p['periods'][0]['months']['2026-03'],0)
        self.assertIsNone(p['periods'][0]['months']['2026-06'])

    def test_reconcile(self):
        for a,b in [(b'48,995',b'49,000'),(b'April',b'March'),(b'>3<',b'>9<'),
                    (b'March 1,',b'March 2,'),(b'2026-05-04',b'2026-04-04')]:
            with self.assertRaises(ValueError):
                r.quota(report().replace(a,b))

    def test_revisions_are_append_only(self):
        first=r.save([],{'used':1},b'a','source')
        self.assertEqual(first,r.save(first,{'used':1},b'b','source'))
        second=r.save(first,{'used':0},b'c','source')
        self.assertEqual([rr['used'] for rr in second],[1,0])
