# 三国杀武将藏馆：GitHub 网页上传版

这个版本专门用于不使用 GitHub Desktop、只在 GitHub 网站上传文件的情况。

图片已拆成多个小文件夹，每次上传都不会超过 GitHub 单次 100 个文件的限制。

## 建议上传顺序

第一次提交：

- `index.html`
- `styles.css`
- `app.js`
- `favicon.svg`
- `.nojekyll`
- `README.md`
- `data` 文件夹

之后每次提交一个图片文件夹，共分七次：

1. `thumbs-01`
2. `cards-01`
3. `thumbs-02`
4. `cards-02`
5. `thumbs-03`
6. `cards-03`
7. `extras`

每个文件夹里的文件数量都不超过 71 个。

## GitHub Pages 设置

1. 打开仓库的 **Settings → Pages**。
2. 选择 **Deploy from a branch**。
3. 分支选择 `main`。
4. 目录选择 `/ (root)`。
5. 点击 `Save`。

网站地址通常为：

`https://你的GitHub用户名.github.io/仓库名称/`

本网站为非官方玩家自制资料归档。
