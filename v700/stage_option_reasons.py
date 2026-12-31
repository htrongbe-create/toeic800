"""Freeze additional complete authored reason exam blocks, append-only."""
from pathlib import Path
import argparse,json,sys
from install_option_reasons import load_reasons,parse,read,check,digest,expected_ids,CANON,atomic_write

def stage(root,author,through):
    prior,last=load_reasons(root)
    source=read(author)
    check(source.get('schema')=='ec700-option-reasons-v1' and source.get('hashCanonicalization')==CANON and isinstance(source.get('entries'),dict),'Invalid author source')
    rows=source['entries']
    check(all(rows[k]==r for k,r in prior.items() if k in rows),'Author input conflicts with frozen prior block')
    start=last+1
    check(start<=through<=50,'Choose a new contiguous ending exam')
    keys=expected_ids(start,through)
    check(keys<=set(rows),'Not all 25 authored reason rows available per requested exam')
    chosen={k:rows[k] for k in sorted(keys)}
    name=f'part2-lr{start}-{through}.json'
    p=root/name;check(not p.exists(),'Refusing to overwrite frozen file')
    raw=(json.dumps({'schema':'ec700-option-reasons-v1','hashCanonicalization':CANON,'entries':chosen},ensure_ascii=False,indent=2)+'\n').encode()
    manifest=read(root/'manifest.json');manifest['maps'].append({'file':name,'sha256':digest(raw)})
    mraw=(json.dumps(manifest,indent=2)+'\n').encode()
    # Validate new complete block via new manifest in isolation before writing.
    import tempfile,shutil
    with tempfile.TemporaryDirectory(dir=root.parent) as tmp:
        t=Path(tmp)
        for f in manifest['maps'][:-1]:shutil.copyfile(root/f['file'],t/f['file'])
        (t/name).write_bytes(raw);(t/'manifest.json').write_bytes(mraw)
        load_reasons(t)
    atomic_write(p,raw);atomic_write(root/'manifest.json',mraw)
    print(f'Added complete immutable reason block LR{start}–LR{through} ({len(chosen)} questions); sha256 {digest(raw)}')

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('root',type=Path);a.add_argument('author',type=Path);a.add_argument('--through',type=int,required=True)
    v=a.parse_args();stage(v.root,v.author,v.through)
