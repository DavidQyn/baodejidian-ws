"""生成网站。用法：
  python3 build.py            中英文同一页（现在的做法）-> dist/
  python3 build.py --split    中文 / 和英文 /en/ 各有网址  -> dist-split/
  python3 build.py --preview  另外生成单文件预览 -> dist/preview.html"""
import base64,hashlib,json,os,shutil,subprocess,sys,tomllib
from pathlib import Path
from jinja2 import Environment,FileSystemLoader,StrictUndefined
from markupsafe import Markup,escape
ROOT=Path(__file__).resolve().parent;SRC=ROOT/'src'
SPLIT='--split' in sys.argv;OUT=ROOT/('dist-split' if SPLIT else 'dist');GEN=ROOT/'.gen'
toml=lambda p:tomllib.loads((ROOT/p).read_text('utf8'))

def load_text():
    text={}
    for f in sorted((ROOT/'text').glob('*.toml')):
        if f.stem=='ui':continue
        for group,rows in tomllib.loads(f.read_text('utf8')).items():
            for name,pair in rows.items():
                key=f'{group}.{name}'
                if key in text:raise SystemExit(f'{f.name}: {key} 重复了')
                if not(pair.get('zh') and pair.get('en')):raise SystemExit(f'{f.name}: {key} 缺中文或英文')
                text[key]=pair
    return text

class Page:
    """一页的模板函数。lang 为 None 时中英文都写进页面，由样式决定显示哪种"""
    def __init__(s,text,company,lang):s.text,s.co,s.lang=text,company,lang
    def both(s,zh,en):
        if s.lang:return Markup(escape(zh if s.lang=='zh' else en))
        return Markup(f'<span lang="zh-CN">{escape(zh)}</span><span lang="en">{escape(en)}</span>')
    def t(s,key):
        if key not in s.text:raise SystemExit(f'text/ 里没有 {key}')
        return s.both(**s.text[key])
    def fact(s,name):
        f=s.co[name];v=f.get('value') or ''
        if v:return s.both(v,v)
        if f.get('zh') and f.get('en'):return s.both(f['zh'],f['en'])
        return s.both(Markup(f'<mark>待填：{escape(f["ask"]["zh"])}</mark>'),Markup(f'<mark>To fill in: {escape(f["ask"]["en"])}</mark>'))
    def icon(s,name):return Markup((SRC/f'icons/{name}.svg').read_text('utf8').strip())
    @property
    def email(s):return os.environ.get('SITE_EMAIL') or s.co['email']['value']
    @property
    def tel(s):return 'tel:'+s.co['phone']['value'].replace(' ','')
    @property
    def mailto(s):return f'mailto:{s.email}?subject=%E7%BD%91%E7%AB%99%E8%AF%A2%E7%9B%98%20%2F%20Website%20inquiry' if s.email else '#contact'
    def phone(s):return Markup(f'<a href="{s.tel}">{escape(s.co["phone"]["value"])}</a>')
    def mail(s,attrs,key):return Markup(f'<a{attrs} href="{s.mailto}">{s.t(key)}</a>')
    def mail_address(s):return Markup(f'<a href="{s.mailto}">{s.both(s.email,s.email)}</a>') if s.email else Markup(f'<span>{s.fact("email")}</span>')
    def wechat(s):
        n=escape(s.co['wechat']['value']);return Markup(f'<button class="wx" type="button" data-copy="{n}"><span>{n}</span> <span class="wx-do" aria-live="polite">{s.t("action.copy")}</span></button>')

def main():
    shutil.rmtree(OUT,ignore_errors=True);OUT.mkdir();GEN.mkdir(exist_ok=True)
    text=load_text();co=toml('data/company.toml');site=toml('site.toml')
    (GEN/'ui.json').write_text(json.dumps({k:[v['zh'],v['en']] for k,v in toml('text/ui.toml').items()},ensure_ascii=False))
    subprocess.run(['node','assets.mjs','js',str(OUT),'split' if SPLIT else 'dual'],cwd=ROOT,check=True)
    head=(OUT/'head.js').read_text('utf8').strip();(OUT/'head.js').unlink()
    env=Environment(loader=FileSystemLoader(SRC/'templates'),autoescape=True,undefined=StrictUndefined,trim_blocks=False)
    langs=['zh','en'] if SPLIT else [None];made=[]
    for lang in langs:
        for name,p in site['pages'].items():
            path=('en/' if lang=='en' else '')+p['path'];up='../'*path.count('/');P=Page(text,co,lang);l=lang or 'zh'
            alt=[(c,site['address']+pre+p['path']) for c,pre in(('zh-CN',''),('en','en/'))] if SPLIT and site['address'] else []
            html=env.get_template(p['template']).render(
                {k:getattr(P,k) for k in('t','fact','icon','email','tel','mailto','phone','mail','mail_address','wechat')},
                html_lang='en' if lang=='en' else 'zh-CN',title=p['title'][l],description=p['description'][l],alternates=alt,assets=up,
                home='' if name=='home' else ('../'*p['path'].count('/')),other='' if not SPLIT else up+('' if lang=='en' else 'en/')+p['path'],asset=lambda f:f'{up}{f}@@{f}@@',head_js=Markup(head))
            f=OUT/path/'index.html';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(html,'utf8');made.append(f)
    subprocess.run(['node','assets.mjs','css',str(OUT)],cwd=ROOT,check=True)
    for f in('ui.js','stage.js','site.css','patternfly.css'):  # 版本号＝内容指纹，内容不变网址不变
        tag='?v='+hashlib.sha1((OUT/f).read_bytes()).hexdigest()[:8]
        for h in made:h.write_text(h.read_text('utf8').replace(f'@@{f}@@',tag),'utf8')
    if '--preview' in sys.argv:preview()

def preview():
    """把首页的样式、脚本、字体都塞进一个文件，可以在 srcdoc 小窗里打开"""
    import re
    css=''.join((OUT/f).read_text('utf8') for f in('patternfly.css','site.css'))
    for n in('RedHatTextVF','RedHatDisplayVF'):css=css.replace(f'fonts/{n}.woff2','data:font/woff2;base64,'+base64.b64encode((OUT/f'fonts/{n}.woff2').read_bytes()).decode())
    h=(OUT/'index.html').read_text('utf8')
    h=re.sub(r'<link rel="stylesheet" href="patternfly[^>]*>\n<link rel="stylesheet" href="site[^>]*>',lambda m:f'<style>{css}</style>',h)
    h=re.sub(r'<script src="(\w+\.js)[^>]*></script>',lambda m:'<script>'+(OUT/m[1]).read_text('utf8').replace('</script','<\\/script')+'</script>',h)
    h=re.sub(r'<link rel="icon"[^>]*>\n','',h);assert 'src="' not in h and '<link' not in h
    (OUT/'preview.html').write_text(h,'utf8')
main()
