"""Merge the illustrated field guides into the site's generated static output."""
import json,re,sys
from pathlib import Path
from urllib.parse import urlsplit
from html.parser import HTMLParser
from xml.etree import ElementTree as ET
HERE=Path(__file__).resolve().parent
class Check(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=set();self.headings=0;self.canonical=[];self.refs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='h1':self.headings+=1
        if tag=='link' and a.get('rel')=='canonical':self.canonical.append(a.get('href'))
        if 'id' in a:
            if a['id'].startswith('field-'):assert a['id'] not in self.ids,a['id']
            self.ids.add(a['id'])
        if tag=='a' and a.get('href','').startswith('/') and not a['href'].startswith('//'):self.refs.append(a['href'])
def patch(root,verify=True):
    root=Path(root).resolve()
    spec=json.loads((HERE/'plan.json').read_text(encoding='utf-8'))
    def write(name,data):
        f=(root/name).resolve()
        assert root in f.parents and not f.is_symlink(),f
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_text(data,encoding='utf-8')
    for name,raw in spec['assets'].items():write(name,raw)
    docs={}
    for url,op in spec['routes'].items():
        fn=url.lstrip('/')+'index.html'
        if 'page' in op:
            path=root/fn
            if path.exists() and 'data-field-page' not in path.read_text():raise RuntimeError('Route already exists: '+url)
            doc=op['page']
        else:
            doc=(root/fn).read_text(encoding='utf-8')
            if 'id="field-jump"' not in doc:
                assert re.search(r'<main\b',doc,re.I) and '</main>' in doc and '</head>' in doc,fn
                doc=doc.replace('</head>',op['head']+'</head>',1)
                doc=re.sub(r'<main\b',lambda m:op['bar']+m[0],doc,1,flags=re.I)
                doc=doc.replace('</main>',op['body']+'</main>',1)
        test=Check();test.feed(doc)
        assert test.headings==1 and test.canonical==[spec['origin']+url],(url,test.headings,test.canonical)
        for tag in op['ids']:assert tag in test.ids,(url,tag)
        docs[url]=test
        write(fn,doc)
    if verify:
        for dest in spec['links']:
            loc=urlsplit(dest)
            path=root/loc.path.lstrip('/')
            assert path.is_file() or (path/'index.html').is_file(),dest
            if loc.fragment:assert loc.fragment in docs[loc.path].ids,dest
    if spec['added']:
        path=next((root/n for n in ('sitemap-0.xml','sitemap.xml') if (root/n).is_file() and '<urlset' in (root/n).read_text()),None)
        if path is not None:
            doc=path.read_text()
            for slug in spec['added']:
                url=spec['origin']+slug
                if '<loc>'+url+'</loc>' not in doc:doc=doc.replace('</urlset>','<url><loc>'+url+'</loc></url></urlset>')
            assert all(spec['origin']+slug in doc for slug in spec['added'])
            ET.fromstring(doc)
            write(path.name,doc)
        elif verify:raise RuntimeError('Missing URL set')
    print('Field guides checked',len(docs),'routes,',sum(len(x['ids']) for x in spec['routes'].values()),'questions')
if __name__=='__main__':patch(sys.argv[1])
