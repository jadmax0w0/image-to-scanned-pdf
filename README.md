# Image To Scanned

一个将手机拍摄文档转换为标准扫描件效果并导出 PDF 的三步式 Web 应用：

1. 第一步：拖拽四个角点，对文档区域执行透视裁剪
2. 第二步：对裁剪结果执行扫描增强，模拟 Photoshop 的“高斯模糊 + 划分混合模式”
3. 第三步：进入独立 PDF 页面，设置纸张、方向、页面图像格式与压缩参数后导出 PDF

前端基于 React + TypeScript + Vite，后端基于 Python + Flask + OpenCV。

## 功能特性

- 上传 PNG / JPG / WEBP 图片
- 在画布中自由调整四个裁剪点
- 自动估算透视裁剪后的输出尺寸
- 调用 Python 后端执行四点透视变换
- 调用 Python 后端执行扫描件增强
- 分别预览并下载第一步裁剪结果与第二步扫描结果
- 提供独立 PDF 导出页面，可设置纸张大小、方向、页面图像格式和压缩参数
- 提供独立 Python CLI，可直接把图片转换为扫描件

## 扫描增强算法

扫描增强复刻 Photoshop 的“高斯模糊 + 划分”思路。

对输入图像的每个 RGB 通道分别执行：

```python
background = cv2.GaussianBlur(channel, (blur_size, blur_size), 0)
result = cv2.divide(channel, background, scale=255)
```

原理说明：

- 高斯模糊图像近似局部光照背景
- 原图除以背景后，可以压平阴影和纸张亮度不均
- 文字等深色内容保留较深对比
- 纸张区域趋近纯白，更接近扫描件观感

## 项目结构

```text
.
├── api/
│   ├── app.py               # Flask 接口：/api/transform, /api/scan
│   ├── image_transform.py   # 四点透视变换
│   ├── scan_effect.py       # 扫描增强与 CLI
│   ├── test_image_transform.py
│   └── test_scan_effect.py
├── src/
│   ├── components/          # 控制面板、编辑画布、结果面板
│   ├── pages/Home.tsx       # 前两步图像处理工作台
│   ├── pages/PdfExport.tsx  # 第三步 PDF 导出页面
│   ├── store/editorStore.ts # Zustand 状态管理
│   └── utils/               # API、几何、图像导出与 PDF 工具
├── requirements.txt
└── package.json
```

## 环境准备

### 1. 安装前端依赖

```bash
npm install
```

### 2. 安装 Python 依赖

建议使用虚拟环境。

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 本地运行

### 一条命令同时启动前后端

```bash
npm run dev:all
```

这条命令会同时启动：

- 前端 Vite 开发服务
- 后端 Flask 接口服务

如果你只想单独调试其中一端，也可以继续使用下面的拆分命令。

### 启动 Python 后端

```bash
npm run server:python
```

默认监听 `http://localhost:5000`。

### 启动前端开发服务

```bash
npm run dev
```

默认情况下，前端会请求 `http://localhost:5000`。

如果需要修改后端地址，可设置环境变量：

```bash
VITE_API_BASE=http://localhost:5000
```

## 命令行工具

`api/scan_effect.py` 提供独立 CLI：

```bash
python3 api/scan_effect.py input.jpg output.png --blur-size 35
```

参数说明：

- `input`：输入图片路径
- `output`：输出图片路径
- `--blur-size`：高斯模糊核尺寸，会自动修正为不小于 3 的奇数

## 测试与检查

```bash
npm run check
npm run lint
npm test
npm run test:python
npm run build
```

## 接口说明

### `POST /api/transform`

- 输入：原始图片 + 四个裁剪点 + 可选输出宽高
- 输出：透视裁剪后的 PNG Data URL 与尺寸

### `POST /api/scan`

- 输入：透视裁剪结果图片 + 可选 `blurSize`
- 输出：扫描增强后的 PNG Data URL 与尺寸

## 使用流程

1. 上传原始文档照片
2. 拖拽四个角点，让选区尽量贴近纸张边缘
3. 执行第一步透视裁剪
4. 按需调整第二步的模糊核尺寸
5. 执行第二步转扫描件
6. 进入第三步 PDF 导出页面
7. 设置纸张大小、方向、页面图像格式和压缩参数
8. 查看预计 PDF 大小并导出最终文件
