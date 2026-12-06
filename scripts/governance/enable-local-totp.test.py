import importlib.util, pathlib, unittest
spec = importlib.util.spec_from_file_location("e", pathlib.Path(__file__).with_name("enable-local-totp.py"))
e = importlib.util.module_from_spec(spec); spec.loader.exec_module(e)

class T(unittest.TestCase):
    def ok(self, s):
        out = e.enable(s); e.verify(out); return out
    def test_disabled_defaults(self):
        out = self.ok('[auth.mfa]\nmax_enrolled_factors = 10\n\n[auth.mfa.totp]\nenroll_enabled = false\nverify_enabled = false\n\n[auth.email]\nenable_signup = true\n')
        self.assertIn("[auth.email]\nenable_signup = true", out)       # neighbouring tables untouched
        self.assertIn("max_enrolled_factors = 10", out)
    def test_missing_section(self):
        self.ok('[api]\nenabled = true\n')
    def test_missing_one_key(self):
        out = self.ok('[auth.mfa.totp]\nenroll_enabled = false\n')
        self.assertEqual(out.count("verify_enabled = true"), 1)
    def test_section_last_no_trailing_newline(self):
        self.ok('[auth.mfa.totp]\nenroll_enabled=false\nverify_enabled=false')
    def test_idempotent(self):
        once = self.ok('[auth.mfa.totp]\nenroll_enabled = false\nverify_enabled = false\n')
        self.assertEqual(e.enable(once), once)
    def test_does_not_flip_other_sections(self):
        out = self.ok('[auth.mfa.phone]\nenroll_enabled = false\nverify_enabled = false\n[auth.mfa.totp]\nenroll_enabled = false\nverify_enabled = false\n')
        self.assertIn("[auth.mfa.phone]\nenroll_enabled = false\nverify_enabled = false", out)
    def test_verify_rejects_false(self):
        with self.assertRaises(SystemExit): e.verify('[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = false\n')
if __name__ == "__main__": unittest.main()
