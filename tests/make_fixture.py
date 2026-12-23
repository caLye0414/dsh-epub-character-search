from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
from pathlib import Path
import sys

out = Path(sys.argv[1] if len(sys.argv) > 1 else 'tests/fixtures/sample.epub')
out.parent.mkdir(parents=True, exist_ok=True)

def build(path, title='测试之书：雾港来信', author='测试作者', uid='urn:test:epub:1', ch1=None, ch2=None):
    ch1 = ch1 or '''<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN"><head><title>第一章</title><style>p{color:red}</style><script>var secret="脚本不应出现";</script></head>
<body>
<h1>第一章 初到雾港</h1>
<p>清晨的雾还没散，哈利·波特提着一只旧皮箱走下码头。他今年十一岁，瘦小，额前有一道细细的伤疤。</p>
<p>码头边卖鱼的老妇人抬起头，喊道：&ldquo;哈利，慢些走！&rdquo;她的围裙上沾着鱼鳞。</p>
<p>哈利波特回头笑了笑，没有说话。<!-- 注释不应出现 --></p>
<p>一位穿深蓝色呢大衣的高个子男人站在钟楼下，自我介绍说：&ldquo;我是霍勒斯·格雷，你可以叫我格雷先生。&rdquo;他戴着一副圆框眼镜，神情温和。</p>
<p>格雷先生是雾港中学的校长，也是哈利的监护人的老朋友。&nbsp;<em>雾</em>港的雾气常年不散。<ruby>雾<rt>wù</rt>港</ruby>的夜晚很安静。</p>
</body></html>'''
    ch2 = ch2 or '''<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>第二章</title></head><body>
<h1>第二章 钟楼下的约定</h1>
<p>第二天，哈利又来到钟楼下。他换了一件灰色羊毛外套，口袋上缝着名字。</p>
<p>&ldquo;小哈，&rdquo;格雷先生笑着招呼他，&ldquo;你来得真早。&rdquo;他今天穿着棕色马甲，手里拿着一本旧书。<br/>钟声正好响了三下。</p>
<p>小哈这个名字让哈利想起监护人的话。他性格有些腼腆，却十分固执。</p>
<p>哈利的监护人派猫头鹰送来信件。</p>
</body></html>'''
    container = '''<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'''
    opf = f'''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{title}</dc:title><dc:creator>{author}</dc:creator><dc:language>zh-CN</dc:language><dc:identifier id="uid">{uid}</dc:identifier><dc:publisher>示例出版社</dc:publisher><dc:date>2026</dc:date><dc:description>&lt;p&gt;一本用于测试的示例书。&lt;/p&gt;</dc:description></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ch1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/><item id="ch2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/></manifest>
<spine><itemref idref="ch1"/><itemref idref="ch2"/></spine></package>'''
    nav = '''<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>目录</title></head><body><nav epub:type="toc"><ol><li><a href="text/ch1.xhtml">第一章 初到雾港</a></li><li><a href="text/ch2.xhtml">第二章 钟楼下的约定</a></li></ol></nav></body></html>'''
    with ZipFile(path, 'w') as z:
        z.writestr('mimetype', 'application/epub+zip', compress_type=ZIP_STORED)
        z.writestr('META-INF/container.xml', container, compress_type=ZIP_DEFLATED)
        z.writestr('OEBPS/content.opf', opf, compress_type=ZIP_DEFLATED)
        z.writestr('OEBPS/nav.xhtml', nav, compress_type=ZIP_DEFLATED)
        z.writestr('OEBPS/text/ch1.xhtml', ch1, compress_type=ZIP_DEFLATED)
        z.writestr('OEBPS/text/ch2.xhtml', ch2, compress_type=ZIP_DEFLATED)

build(out)
build(out.with_name('second.epub'), title='另一册：港口旧事', author='另一作者', uid='urn:test:epub:2', ch1='''<html xmlns="http://www.w3.org/1999/xhtml"><head><title>另一册</title></head><body><h1>另一册的开头</h1><p>这里只讲灯塔看守人老周的故事。他每天擦拭镜片，从不离开港口。</p><p>老周说：&ldquo;这座灯塔已经亮了一百年。&rdquo;</p></body></html>''', ch2='''<html xmlns="http://www.w3.org/1999/xhtml"><head><title>另一册的结尾</title></head><body><h1>灯塔的夜</h1><p>夜色降临，老周点亮了灯。远处的船只看见了光。</p></body></html>''')
print('written', out, out.with_name('second.epub'))

# A third fixture with more than ten occurrences of one name across two chapters.
def build_many(path):
    p1 = ''.join(f'<p>第{i}次，林舟沿着河岸走来。他今天穿着蓝色外衣，口袋里装着一封信。河面很平静，船只慢慢驶过。</p>' for i in range(1, 13))
    p2 = ''.join(f'<p>后来第{i}次见到林舟时，他正站在桥头。远处有人在喊“小林，快回来”。</p>' for i in range(1, 5))
    ch1 = f'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>上</title></head><body><h1>上部 河岸</h1>{p1}</body></html>'
    ch2 = f'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>下</title></head><body><h1>下部 桥头</h1>{p2}</body></html>'
    build(path, title='多次出场之书', author='测试作者', uid='urn:test:epub:3', ch1=ch1, ch2=ch2)

build_many(out.with_name('many.epub'))
