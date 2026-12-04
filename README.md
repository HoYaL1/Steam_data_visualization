# Steam 游戏市场分析与数据可视化平台

> 基于 Apache Spark、Go 与 React 的 Steam 游戏市场分析、趋势预测及社区交互平台。

![Go](https://img.shields.io/badge/Go-1.25.8-00ADD8?logo=go&logoColor=white)
![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![Spark](https://img.shields.io/badge/Apache%20Spark-PySpark-E25A1C?logo=apachespark&logoColor=white)
![MySQL](https://img.shields.io/badge/Database-MySQL-4479A1?logo=mysql&logoColor=white)
![ECharts](https://img.shields.io/badge/ECharts-5.5-AA344D)

## 1. 项目介绍

本项目为毕业设计项目，围绕 Steam 平台 2021—2025 年游戏市场数据开展分析与可视化。系统通过 PySpark 完成数据处理、KMeans 市场聚类及趋势预测，将分析结果写入 MySQL，再由 Go 后端提供 REST API，最终通过 React 和 ECharts 进行交互式展示。

除市场分析外，平台还实现了面向游戏开发者的辅助决策功能，以及面向玩家的游戏收藏、偏好推荐、评论评分与论坛互动功能，并通过用户认证及角色权限实现不同业务场景的管理。

## 2. 核心功能

| 模块 | 功能说明 |
| --- | --- |
| 市场可视化大屏 | 热门游戏 Top 10、市场趋势、月度统计、市场聚类画像与散点图 |
| 游戏类型分析 | 类型分布、年度变化、聚合统计、类型组合与类型聚类展示 |
| 市场趋势预测 | 历史数据与 2026—2027 年预测结果展示、模型评估及类型级预测 |
| 游戏开发顾问 | 成功潜力、定价策略、类型组合、发布时机、竞品格局、风险及投入产出分析 |
| 收藏与推荐 | 收藏管理、偏好统计、基于收藏特征的候选筛选及多维度评分推荐 |
| 游戏广场与社区 | 游戏详情、帖子发布、评论、点赞、点踩、举报、多维评分及热门游戏展示 |
| 用户中心 | 注册登录、个人资料修改、头像上传、密码修改及账号注销 |
| 管理后台 | 用户列表及角色管理，支持 player、developer、admin 三类角色 |

## 3. 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 18.3、TypeScript 5.6、Vite 6、React Router 6、Tailwind CSS 3.4、ECharts 5.5、Framer Motion |
| 后端 | Go 1.25.8、Gin 1.12、GORM 1.31、Viper、REST API |
| 数据库 | MySQL、MySQL JDBC Connector |
| 数据处理 | Apache Spark、PySpark、Spark SQL、Spark MLlib |
| 机器学习与统计 | KMeans、StandardScaler、PCA、Linear Regression、ARIMA、Holt-Winters、NumPy、Pandas、statsmodels、scikit-learn |
| 认证与权限 | JWT（HMAC-SHA256 签名）、角色权限中间件 |

## 4. 系统架构

```mermaid
flowchart TB
    UI[React + TypeScript + ECharts]
    API[Go + Gin REST API]
    BIZ[市场分析 / 预测 / 顾问 / 推荐 / 社区 / 用户管理]
    DB[(MySQL)]
    CSV[Steam CSV 2021-2025]
    ETL[PySpark 数据导入]
    ML[KMeans + PCA]
    TS[Linear Regression + ARIMA + Holt-Winters]
    UI <-->|HTTP / JSON| API
    API --> BIZ
    BIZ <-->|GORM / SQL| DB
    CSV --> ETL
    ETL -->|JDBC| DB
    CSV --> ML
    ML -->|JDBC| DB
    DB --> TS
    TS -->|JDBC| DB
```

系统采用离线分析与在线业务服务分离的设计：Spark 脚本负责批量数据处理与模型计算，后端查询数据库中的分析结果并提供业务接口，前端负责图表展示与交互。开发环境下，Vite 将 `/api`、`/user` 和 `/static` 请求代理至 Gin 服务。

## 5. 数据分析与算法实现

### 5.1 数据导入与预处理

数据文件位于 `Steam/DataSource/a_steam_data_2021_2025.csv`，包含游戏 AppID、名称、发行年份及日期、类型、分类、价格、推荐数、开发商和发行商等字段。

项目提供普通 Python 和 PySpark 两种数据导入方式。PySpark 导入脚本将游戏主体信息与类型、分类、开发商、发行商等关联信息分别写入 MySQL，便于后续统计和关联查询。

### 5.2 KMeans 游戏市场聚类

聚类脚本：[`spark_cluster_analysis.py`](Steam/SparkScript/spark_cluster_analysis.py)

处理流程：

1. 读取 CSV 并清洗无效数据。
2. 提取四维特征：游戏价格、`log1p(recommendations)`、发行年份、是否免费。
3. 使用 VectorAssembler 构造特征向量，通过 StandardScaler 标准化。
4. 使用轮廓系数评估候选 K 值；当前实现最终固定 `K = 4`，随机种子为 42。
5. 通过 KMeans 生成聚类标签及市场群体画像。
6. 使用 PCA 将标准化特征降至二维，用于前端聚类散点图展示。
7. 通过 JDBC 保存聚类结果。

| 输出表 | 用途 |
| --- | --- |
| `game_market_cluster_analysis` | 聚类群体画像及统计指标 |
| `game_cluster_label` | 游戏聚类标签 |
| `game_cluster_coords` | PCA 二维坐标 |

PCA 用于展示，KMeans 在标准化后的四维特征上执行，而非在二维可视化坐标上训练。

### 5.3 市场趋势预测

预测脚本：[`spark_trend_prediction.py`](Steam/SparkScript/spark_trend_prediction.py)

系统基于 2021—2025 年历史数据，生成 2026、2027 年的市场及类型级趋势预测。全局指标包括游戏发行数量、价格及推荐数等市场统计指标，类型级预测关注各类型游戏数量变化。

| 模型 | 实现方式 |
| --- | --- |
| Linear Regression | Spark MLlib 线性回归 |
| ARIMA | statsmodels 时间序列模型 |
| Holt-Winters | statsmodels 指数平滑模型 |

模型对比使用 MAE、RMSE、MAPE 和 R² 等指标，预测结果包含预测值与上下界，并写入 `trend_prediction_results` 和 `prediction_model_metrics`。

由于历史年度样本较少，预测结果适合作为市场趋势探索与毕业设计演示，不宜视为经过充分验证的商业预测。

### 5.4 游戏开发辅助决策

顾问模块结合历史市场统计、已导出的 KMeans 模型参数、标准化特征和欧氏距离计算，对游戏开发方案进行七个维度的分析：成功潜力、定价、类型搭配、发布时机、竞品、风险和投入产出。

该模块采用数据统计与规则分析，不依赖大语言模型。收入及回本周期等结果属于基于假设的估算，并不代表实际销量或收益。

### 5.5 个性化游戏推荐

推荐模块基于用户收藏建立偏好画像，结合游戏类型、价格、推荐热度、发行年份等信息进行候选筛选和评分排序，并提供推荐理由。当前实现属于基于内容特征与规则的推荐方式。

## 6. 项目目录

```text
Steam_data_visualization/
├── README.md
├── .gitignore
└── Steam/
    ├── Conf/                    # 数据库配置（本地）
    ├── DataBase/
    │   ├── gorm/                # 数据查询与业务数据操作
    │   ├── model/               # 数据模型
    │   ├── init.sql             # 基础数据库结构
    │   ├── cluster.sql          # 聚类相关表结构
    │   └── prediction.sql       # 预测相关表结构
    ├── DataSource/
    │   ├── a_steam_data_2021_2025.csv
    │   └── import_data.py       # 普通 Python 导入脚本
    ├── Handler/
    │   ├── gin/                 # HTTP 请求处理
    │   └── model/               # 请求与业务模型
    ├── Main/main.go             # 后端启动入口及路由注册
    ├── SparkScript/
    │   ├── spark_import_data.py
    │   ├── spark_cluster_analysis.py
    │   └── spark_trend_prediction.py
    ├── Util/                    # 配置、哈希、JWT 与权限中间件
    ├── Views/img/               # 图片及社区静态资源
    ├── web/
    │   ├── src/
    │   │   ├── api/             # API 请求封装
    │   │   ├── components/      # 公共组件与布局
    │   │   ├── hooks/           # 认证等 Hooks
    │   │   ├── pages/           # 业务页面
    │   │   ├── router/          # 前端路由
    │   │   ├── types/           # TypeScript 类型
    │   │   └── utils/           # 工具函数
    │   ├── package.json
    │   └── vite.config.ts
    ├── go.mod
    └── go.sum
```

## 7. 本地运行指南

以下步骤基于当前仓库源码整理，以 Windows PowerShell 为例，尚未进行全新环境的端到端部署验证。

### 7.1 环境准备

- Git、Go 1.25.8 或兼容版本
- Node.js（建议使用兼容 Vite 6 的 LTS 版本）、npm
- MySQL
- Python、JDK、Apache Spark / PySpark（版本需相互兼容）
- MySQL Connector/J 8.0.33（与分析脚本示例一致）

### 7.2 克隆项目

```powershell
git clone https://github.com/HoYaL1/Steam_data_visualization.git
cd Steam_data_visualization/Steam
```

### 7.3 初始化数据库

在 MySQL 客户端中，从 `DataBase` 目录执行 `init.sql`、`cluster.sql` 和 `prediction.sql`，后两者应在 `steam` 数据库中执行。初始化脚本含有删除已有表的语句，请仅用于新建数据库或已备份的开发环境。

创建或修改本地 `Conf/db.yaml`，示例（请替换为自己的数据库账号与密码）：

```yaml
steam:
  user: your_user
  pass: your_password
  host: 127.0.0.1
  port: "3306"
  log: sql.log
```

后端数据库名称在 `MysqlConnection.go` 中指定为 `steam`。启动前需要创建日志目录：

```powershell
New-Item -ItemType Directory -Force log
```

### 7.4 导入数据与生成分析结果

安装 Python 依赖：

```powershell
python -m pip install pyspark numpy pandas statsmodels scikit-learn pymysql
```

当前 Spark 数据导入与聚类脚本中包含本机绝对 CSV 路径，运行前请将 `CSV_PATH` 修改为实际数据文件路径，同时调整各脚本中的 MySQL 连接参数，并准备 JDBC 驱动 JAR 文件。

在 `Steam` 目录执行（将 `PATH_TO_JAR` 替换为驱动实际路径）：

```powershell
spark-submit --jars "PATH_TO_JAR" SparkScript/spark_import_data.py
spark-submit --jars "PATH_TO_JAR" SparkScript/spark_cluster_analysis.py
spark-submit --jars "PATH_TO_JAR" SparkScript/spark_trend_prediction.py
```

也可以使用 `DataSource/import_data.py` 作为原始数据导入的替代方式，需从 `DataSource` 目录运行并配置数据库连接。请勿在已有业务数据的数据库中随意重复执行覆盖写入脚本；Spark 导入、聚类及预测脚本包含覆盖表或清理旧结果的操作。

### 7.5 启动 Go 后端

在 `Steam` 目录运行：

```powershell
go mod download
go run ./Main
```

后端默认监听 `http://localhost:8080`，启动时初始化数据库连接，并自动迁移部分用户收藏、评论和论坛业务表。

### 7.6 启动 React 前端

另开终端，在 `Steam/web` 目录运行：

```powershell
npm ci
npm run dev
```

浏览器访问 `http://localhost:3000`，注册并登录后即可进入系统。

前端生产构建命令：

```powershell
npm run build
```

构建结果位于 `web/dist/`。当前 Go 入口将首页重定向到前端开发服务器，生产部署需要另行配置静态文件托管或反向代理。

## 8. 主要 API

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/user/register` | 用户注册 |
| POST | `/user/login` | 用户登录 |
| GET | `/user/info` | 当前用户信息 |
| GET | `/api/games/search` | 游戏搜索 |
| GET | `/api/dashboard/top10` | 热门游戏排行 |
| GET | `/api/dashboard/market-trends` | 市场趋势 |
| GET | `/api/dashboard/market-cluster` | 市场聚类 |
| GET | `/api/dashboard/cluster-scatter` | PCA 散点图 |
| GET | `/api/dashboard/genre-overview` | 类型概览 |
| GET | `/api/prediction/trends` | 全局预测 |
| GET | `/api/prediction/genre-trends` | 类型预测 |
| GET | `/api/prediction/models` | 模型评估 |
| POST | `/api/advisor/analyze` | 开发方案分析 |
| GET | `/api/user/favorite/recommend` | 个性化推荐 |
| GET | `/api/forum/posts` | 社区帖子列表 |
| GET | `/api/admin/users` | 管理员用户列表 |

大部分业务接口使用 JWT 认证中间件；收藏和管理员相关接口额外进行角色校验。

## 9. 工程实现特点

- 前后端分离，使用 REST API 实现业务交互。
- Spark 离线处理与 Go 在线服务分离，避免在每次请求时重复执行模型训练。
- GORM 数据访问层、模型层和 HTTP Handler 分层组织。
- 数据库连接池、预编译语句、日志记录及部分业务表自动迁移。
- JWT 身份认证及角色权限中间件。
- Go HTTP 服务支持优雅停机。
- ECharts 将统计、聚类及预测结果转化为交互式图表。

## 10. 项目展示

### 10.1 登录页面

![登录页面](docs/screenshots/login.webp)

### 10.2 注册页面

![注册页面](docs/screenshots/register.webp)

### 10.3 宏观市场趋势

![宏观市场趋势](docs/screenshots/dashboard.webp)

### 10.4 游戏类型聚类与深度分析

![游戏类型聚类与深度分析](docs/screenshots/genre.webp)

### 10.5 AI 游戏发行顾问

![AI 游戏发行顾问](docs/screenshots/advisor.webp)

### 10.6 游戏广场

![游戏广场](docs/screenshots/community.webp)

## 11. 安全与后续改进

- 数据库账号密码及 JWT 签名密钥应通过本地配置或环境变量管理，不应提交到公开仓库。
- 当前代码包含默认管理员初始化逻辑，正式部署前应移除固定凭据并修改已有管理员密码。
- 建议将 Spark 脚本中的绝对路径及数据库连接参数改为统一配置或命令行参数。
- 增加自动化测试、可复现的依赖版本配置及 Docker Compose 部署方案。
- 补充更长时间跨度的数据及滚动验证，提高趋势预测评估的可靠性。

## 12. 作者与项目说明

- GitHub：[HoYaL1](https://github.com/HoYaL1)
- 项目仓库：[Steam_data_visualization](https://github.com/HoYaL1/Steam_data_visualization)
- 项目性质：毕业设计 / 学习与研究实践

本项目用于学习、数据分析及软件工程实践。Steam 为 Valve 的游戏平台，本项目并非 Steam 官方产品。数据集来源于Kaggle平台公开数据https://www.kaggle.com/datasets/artermiloff/steam-games-dataset。
