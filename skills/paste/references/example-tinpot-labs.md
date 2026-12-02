# Example: Paste for Tinpot Labs

> Match its specificity (counts given, masked value shown, links pulled out of the body), not its destination, content or numbers.

One finished `/paste linkedin` result for an invented company: Tinpot Labs, a feature-flag service. The person pasted terminal output from a release script and a draft line.

## Secret check

Spotted what looks like a Tinpot API token (`tp_live_` prefix, high entropy): `tp_l...9qXe`. Continue, redact, or abort?

The person answered "redact". The token is replaced with `[REDACTED]`.

## Preview

Destination: LinkedIn

```
Tinpot 4.2 is out.

Flag evaluations now log the rule that matched, so "why did user 812 see the new checkout?" is one query, not an afternoon.

Release notes and the migration note are in the first comment.

Token used in the demo: [REDACTED]
```

## Cleaning summary

Stripped 31 ANSI codes, 14 box-drawing characters, 3 prompt artifacts; collapsed 2 runs of blank lines. 268 characters (LinkedIn comfort line 400). Copied to clipboard.

## Warnings

- 1 URL removed from the body: `https://tinpot.dev/changelog/4-2`. Links go in the first comment (LinkedIn) or the reply (X).
