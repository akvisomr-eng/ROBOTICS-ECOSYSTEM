# ROBOTICS ECOSYSTEM — Local Preview

**Why the double-click of `lab/assembly/index.html` looked wrong:**

The site is an optimized Next.js App Router export, built for production at
`/functions/v1/site/{edu,lab}`. Its HTML/CSS/JS/RSC payload all reference
**absolute** URLs (`/functions/v1/site/lab/_next/...`). Opening the file
directly in a browser (`file://`) resolves those against the filesystem root,
so every asset 404s and the page renders as bare text. This is expected
behavior, not a bug in the export.

**The fix — serve it over http instead of file://:**

**Windows:** double-click `Start Local Preview.bat`
**macOS / Linux:** `sh start-preview.sh`

Either launcher starts a tiny local server (`serve-preview.py`, Python 3.8+,
no other dependencies) and opens the browser to:

```
http://127.0.0.1:8765/functions/v1/site/
```

The URL prefixes match the build's basePath exactly, so
`/functions/v1/site/lab/`, `/functions/v1/site/edu/` and all assets load
correctly — same code and styling as the live deployment.

To stop the server, close the console window it opened (or Ctrl+C in it).

**Production:** https://hbzxcassmvuymkhihmgp.supabase.co/functions/v1/site/
