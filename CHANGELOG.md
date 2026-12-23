# 更新日志

本文件记录插件的所有公开版本。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

<!--
发布新版本时：
1. 在 package.json 中修改 version；
2. 在文件顶部添加一个新的 `## [x.y.z] - YYYY-MM-DD` 小节；
3. 同步更新 README.md 中的当前版本、安装包名称和兼容性；
4. 提交代码后由发布工具推送对应的 vx.y.z 标签。
不要重复使用已经发布过的版本号。
-->

## [0.1.0] - 2026-12-23

### 新增

- 使用 DSH Plugin Workbench 初始化独立的公开插件仓库。
- 提供 DSH bundle 清单、中英文界面元数据、原创图标和基础发布校验。
- 配置 GitHub Actions：标签 `v0.1.0` 自动构建并发布版本归档、README、更新日志和校验文件。
