# 宝德机电网站

宝德机电的公司网站，纯静态网页，用 GitHub Pages 发布。

## 文件夹

| 位置 | 是什么 |
| --- | --- |
| `data/company.toml` | 公司资料：电话、微信、邮箱、地址、工序、材料、交期 |
| `text/` | 网页上的文字，中英文写在一起 |
| `site.toml` | 有哪些页面、每页的标题 |
| `src/` | 网页的模板、样式、脚本、图标 |
| `build.py`、`assets.mjs` | 把上面这些拼成网页 |
| `tools/` | 生成、检查、发布用的命令 |
| `tests/` | 用真浏览器检查网页 |
| `quote/` | 报价计算工具，自成一套，原样发布，从“报价”按钮进去 |
| `.github/` | GitHub 自动检查和发布 |
| 根目录的 `index.html`、`*.js`、`*.css`、`fonts/` 等 | 生成出来的网页，不要手改，下次发布会被盖掉 |

## 改文字、改公司资料

- 公司资料只改 `data/company.toml`。引号里留空，网页上会显示黄色“待填”。
- 其他文字改 `text/` 里的文件，中文是 `zh`，英文是 `en`，两个都要写。
- 换了电话号码，要先登记才能发布：运行下面的发布命令，它会显示一个“登记码”，把它加进 `tools/public-ok.txt`，再运行一次。

## 生成和查看

需要 Python 3.11 以上和 Node.js 22 以上。其他工具第一次运行时自动装好。

```
npm run build      生成网页：dist/ 是要发布的，preview/preview.html 是单文件预览
npm test           生成、快速检查、用真浏览器检查一遍，约一分钟
```

## 发布

```
bash tools/publish.sh "改了什么"
```

它先查证件和密钥，再生成网页、快速检查，都通过才推送到 `main`，一两分钟后线上更新。有一项没通过就不会推送。推送以后 GitHub 还会用 Chrome 和 Safari 的内核各检查一遍，只报告，不影响发布。

现在网页由仓库根目录直接发布。以后要改由 GitHub Actions 发布：打开仓库的 Settings → Pages，把 Source 从 “Deploy from a branch” 改成 “GitHub Actions”，再到 Actions → 网站 → Run workflow 运行一次。发布命令不变，它会自己认出来。

`.nojekyll` 要一直留着。

## 绝对不能放进来的东西

这个仓库是公开的，推上去就等于公开，事后删掉别人也能翻到。

- 营业执照、许可证、合同、图纸的照片或扫描件
- 身份证照片、身份证号
- 密码、密钥
- 客户资料、没打算公开的手机号

发布命令会拦下大部分，但不能只靠它。图片确认可以公开后，把提示里的登记码加进 `tools/public-ok.txt`。

## 授权

- 本仓库的代码用 GNU 通用公共许可证第 2 版（GPL-2.0-only），全文见 `LICENSE`。
- 公司名称、标志、文案、照片和联系方式不在授权范围内，归宝德机电所有。
- David Qiu 的个人标志和“Engineered by David Qiu”署名（`engineered-light.svg`、`engineered-dark.svg`）不在 GPL-2.0 授权范围内，归 David Qiu 所有，按 CC BY-NC-ND 4.0 授权：要署名，不能商用，不能改动后再发布；商标权不在授权内。原件和许可证在 [DavidQyn/design](https://github.com/DavidQyn/design)。
- PatternFly 6.7.0：MIT，见 `PATTERNFLY-LICENSE.txt`。
- Red Hat 字体（裁剪后改名 BD Text、BD Display）：SIL OFL 1.1，见 `fonts/OFL.txt`。

第三方的两个授权文件要和网页一起发布，不能删。
