"""比较两份首页的标记是否完全一致（忽略脚本、版本号、换行）。python3 tests/markup.py 旧.html 新.html"""
import re,sys,difflib
def norm(p):
    s=open(p,encoding='utf8').read();s=re.sub(r'<script.*?</script>','',s,flags=re.S);s=re.sub(r'\?v=\w{8}','',s);s=re.sub(r'\n+','',s);return re.sub(r'(<[^>]+>)',r'\n\1',s).split('\n')
a,b=map(norm,sys.argv[1:3]);d=list(difflib.unified_diff(a,b,lineterm='',n=0));print(f'{len(a)} 行，不同 {len(d)}');print('\n'.join(d[:30]));sys.exit(bool(d))
