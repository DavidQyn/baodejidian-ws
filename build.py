"""生成网站。用法：
  python3 build.py            中英文同一页（现在的做法）-> dist/
  python3 build.py --split    中文 / 和英文 /en/ 各有网址  -> dist-split/
  python3 build.py --preview  另外生成单文件预览 -> preview/preview.html（不发布）
  python3 build.py --fonts    按样式里的 unicode-range 重新裁剪字体 -> src/static/fonts/（需要 fonttools 和 brotli，平时不用运行）"""
import base64,hashlib,json,mimetypes,os,re,shutil,subprocess,sys,tomllib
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

def font_chars():
    """英文字体包含哪些字符，以 10-base.css 里的 unicode-range 为准"""
    sets=set(re.findall(r'unicode-range:([^;}]+)',(SRC/'css/10-base.css').read_text('utf8')))
    if len(sets)!=1:raise SystemExit('10-base.css 里几处 unicode-range 不一样')
    return {c for a,b in re.findall(r'U\+(\w+)(?:-(\w+))?',sets.pop()) for c in range(int(a,16),int(b or a,16)+1)}

def check_chars(pages):
    """网页上的字符，要么在英文字体里，要么是中文（用系统字体）；箭头故意用系统字体。其他的提醒一下"""
    have=font_chars();odd={}
    for name,html in pages:
        for ch in re.sub(r'<(script|style)\b.*?</\1>','',html,flags=re.S):
            c=ord(ch)
            if c in have or c in(9,10,13) or 0x2190<=c<=0x21FF or 0x2E80<=c<=0x9FFF or 0xFF00<=c<=0xFFEF or c>=0x20000:continue
            odd.setdefault(ch,name)
    for ch,name in odd.items():print(f'提醒：{name} 里的“{ch}”(U+{ord(ch):04X}) 不在英文字体里，会用系统字体显示；要加就改 10-base.css 的 unicode-range 再运行 build.py --fonts',file=sys.stderr)

def make_fonts():
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    for part,top in('Text',700),('Display',900):  # 只去掉细体；粗的一端不动，否则轮廓要重新取整，和原字体差一点点
        f=instancer.instantiateVariableFont(TTFont(ROOT/f'node_modules/@patternfly/patternfly/assets/fonts/RedHat{part}/RedHat{part}VF.woff2'),{'wght':(400,top)})
        lack=font_chars()-set(f.getBestCmap())
        if lack:raise SystemExit('原字体也没有：'+' '.join(f'U+{c:04X}' for c in sorted(lack)))
        o=subset.Options();o.layout_features=['kern','liga','calt','ccmp','locl','mark','mkmk'];o.name_IDs=[0,1,2,3,4,5,6,13,14]
        s=subset.Subsetter(o);s.populate(unicodes=font_chars());s.subset(f)
        for r in f['name'].names:  # OFL：改过的字体不能用原名
            if r.nameID in(1,3,4,6):r.string=f'BD{part}' if r.nameID in(1,6) else f'BD{part} subset'
        f.flavor='woff2';f.save(SRC/f'static/fonts/bd-{part.lower()}.woff2')

SKIP=re.compile(r'(<(script|style|pre|textarea)\b.*?</\2>|<!--.*?-->|<(?:"[^"]*"|\'[^\']*\'|[^>"\'])*>)',re.S)
def shrink(html):
    """压缩空白：连续空白合成一个，有换行就留换行，显示完全不变；<head> 里标签之间的空白和注释去掉"""
    out=[];head=True;parts=SKIP.split(html)  # 每三项：文字、标签（或整段脚本样式）、第二个括号
    for i in range(0,len(parts),3):
        text=parts[i];tag=parts[i+1] if i+1<len(parts) else ''
        out.append('' if head and not text.strip() else re.sub(r'[ \t\r\n]+',lambda m:'\n' if '\n' in m[0] else ' ',text))
        if tag.startswith('<body'):head=False
        if not tag.startswith('<!--'):out.append(tag)
    return ''.join(out)

def stage_last(html):
    """模型脚本不挡首屏：低优先级提前下载，等网页读完再运行；下载失败就用没有动画的静态版"""
    m=re.search(r'<script src="([^"]*stage\.js[^"]*)"[^>]*></script>',html)
    if not m:return html
    html=html.replace(m[0],f'<script src="{m[1]}" defer></script>')
    return html.replace('<!--CSS-->',f'<link rel="preload" as="script" fetchpriority="low" href="{m[1]}">\n<!--CSS-->')

def policy(html):
    """内容安全策略：只许运行本站的脚本和写在网页里的那一段（按指纹认），不许连外部网站"""
    own=[f"'sha256-{base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()}'" for s in re.findall(r'<script>(.*?)</script>',html,re.S)]
    rule=f"default-src 'none'; script-src 'self' {' '.join(own)}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'none'; base-uri 'none'"
    return re.sub(r'<meta charset="?utf-8"?>',lambda m:m[0]+f'<meta http-equiv="Content-Security-Policy" content="{rule}">',html,count=1)

def finish(html,up):
    """样式里的图片、字体改成相对本页的网址；所有引用加版本号＝内容指纹，内容不变网址不变"""
    tag=lambda f:'?v='+hashlib.sha1((OUT/f).read_bytes()).hexdigest()[:8]
    html=re.sub(r'<style>.*?</style>',lambda s:re.sub(r'url\(["\']?(?!data:|https?:|#)([^)"\'?]+)["\']?\)',lambda m:f'url({up}{m[1]}{tag(m[1])})',s[0]),html,flags=re.S)
    return shrink(re.sub(r'@@(.+?)@@',lambda m:tag(m[1]),html))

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
            f=OUT/path/'index.html';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(stage_last(html),'utf8');made.append((f,up))
    subprocess.run(['node','assets.mjs','css',str(OUT)],cwd=ROOT,check=True);(OUT/'.nojekyll').touch()
    for f,up in made:f.write_text(policy(finish(f.read_text('utf8'),up)),'utf8')
    check_chars([(str(f.relative_to(OUT)),f.read_text('utf8')) for f,up in made])
    if '--preview' in sys.argv:preview()

def preview():
    """把首页的脚本、字体、图片都塞进一个文件，可以在 srcdoc 小窗里打开。放在 preview/，不随网站发布"""
    data=lambda m:f'url(data:{mimetypes.guess_type(m[1])[0] or "font/woff2"};base64,{base64.b64encode((OUT/m[1]).read_bytes()).decode()})'
    h=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',(OUT/'index.html').read_text('utf8')) # 预览的脚本都写在网页里，不用策略
    h=re.sub(r'<script src="([\w.]+\.js)[^>]*></script>',lambda m:'<script>'+(OUT/m[1]).read_text('utf8').replace('</script','<\\/script')+'</script>',h)
    h=re.sub(r'<style>.*?</style>',lambda s:re.sub(r'url\((?!data:|#)([^)?]+)[^)]*\)',data,s[0]),h,flags=re.S)
    h=re.sub(r'<link rel="(?:icon|preload)"[^>]*>','',h)
    for bad in(' src="','<link','?v='):
        if bad in h:raise SystemExit(f'预览里还有外部文件：{h[h.index(bad)-60:h.index(bad)+80]}')
    (ROOT/'preview').mkdir(exist_ok=True);(ROOT/'preview/preview.html').write_text(h,'utf8')
if '--fonts' in sys.argv:make_fonts()
else:main()
