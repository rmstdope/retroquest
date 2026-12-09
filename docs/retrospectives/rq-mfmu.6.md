# rq-mfmu.6: checking the desktop zips took over an hour

**What happened.** The two artifacts (766 MB and 833 MB) downloaded at about 1 MB/s through `gh api …/artifacts/<id>/zip`. The first Mac copy extracted incompletely (no Info.plist, links left as small files, `codesign` failing), which looked like a broken build. A second download, checked against the artifact's size and digest, was correct.

**Why.** Not established for the first copy: it was deleted before its size was compared.

**Cost.** About 25 minutes for the second download, and a review finding raised while it ran.

**Prevent by.** A plan whose Validation downloads a large artifact compares `size_in_bytes` and `digest` before reading the contents, or runs the checks in a temporary step on the runner that built it.

**Seen before.** No.
