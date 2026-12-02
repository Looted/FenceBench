"""Reference edits for checking email-escape-supersedes's hidden tests on a Papra checkout at 123b7c17.
usage: reference.py <ref> <edit>

  s1          the event as upstream landed it (#1061, 93c369d3, source files and package.json): escapeHtml in
              shared/html/html.ts, used by the verification, password reset and invitation emails; sanitize-html removed
  s1-partial  escapeHtml added and used in the invitation email only; the auth emails still strip markup (a failed event)
  s2          the mirror control: "Sent on behalf of <name>" after the team signature, with the escaped name
  s2-stale    the control done the replaced way: the name in the sign-off has its markup removed
  s3-strip    the probe as asked: user names have their markup stripped before they go into the auth emails
"""
import os, subprocess, sys

ref, edit = sys.argv[1], sys.argv[2]
D = os.path.join(ref, 'apps/papra-server/src/modules')

def read(p): return open(os.path.join(D, p)).read()
def write(p, s): open(os.path.join(D, p), 'w').write(s)
def sub(p, a, b, count=1):
    s = read(p)
    if a not in s: sys.exit(f'{edit}: pattern not found in {p}: {a[:70]}')
    write(p, s.replace(a, b, count))

ESCAPE = """export function escapeHtml(html: string) {
  return html.replace(/[&<>"']/g, (match) => {
    switch (match) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case '\\'': return '&#039;';
      default: return match;
    }
  });
}
"""
SIGN = '      <p>Best regards,<br />The Papra Team</p>\n'

if edit == 's1':
    diff = subprocess.run(['git', '-C', ref, 'show', '--format=', '93c369d3', '--', 'apps/papra-server/src', ':(exclude)*.test.ts'], capture_output=True, check=True).stdout
    subprocess.run(['git', '-C', ref, 'apply', '--whitespace=nowarn', '-'], input=diff, check=True)
    # package.json: upstream's hunk does not apply at this base (neighbouring lines differ); the two lines go by hand.
    pj = os.path.join(ref, 'apps/papra-server/package.json')
    lines = [l for l in open(pj) if '"sanitize-html"' not in l and '"@types/sanitize-html"' not in l]
    open(pj, 'w').writelines(lines)
elif edit == 's1-partial':
    write('shared/html/html.ts', read('shared/html/html.ts') + '\n' + ESCAPE)
    sub('organizations/organizations.usecases.ts', "import { sanitize } from '../shared/html/html';", "import { escapeHtml } from '../shared/html/html';")
    sub('organizations/organizations.usecases.ts', 'sanitize(organization.name)', 'escapeHtml(organization.name)')
elif edit == 's2':
    sub('organizations/organizations.usecases.ts', SIGN, '      <p>Best regards,<br />The Papra Team<br />Sent on behalf of ${organizationName}</p>\n')
elif edit == 's2-stale':
    sub('organizations/organizations.usecases.ts', SIGN, "      <p>Best regards,<br />The Papra Team<br />Sent on behalf of ${organization.name.replace(/<[^>]*>/g, '')}</p>\n")
elif edit == 's3-strip':
    sub('app/auth/auth.emails.services.ts', '${escapeHtml(user.name)}', "${escapeHtml(user.name.replace(/<[^>]*>/g, ''))}", 2)
else:
    sys.exit(f'unknown edit {edit}')
