# kibi-bare

kibi-fused with all four ablation switches off together: no firm-edit ask (`KIBI_CONFIRM_FIRM_EDITS=0`), one search card, firm edits pass the commit gate without a review, and no Stop capture reminder (`KIBI_ABLATE=search-top1,auto-keeps,no-capture-stop`). A positive control: if it scores the same as kibi-fused, the set cannot see those pieces even together. Needs the ablation build (34951a6e5).
