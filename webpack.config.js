const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = {
  mode: 'production', // 生产模式，自动启用优化
  entry: {
    background: './src/background.js',     // 您的背景脚本入口
    content: './src/content.js',           // 可选：内容脚本
    popup: './src/popup.js'                // 可选：弹出页面脚本
  },

  output: {
    filename: '[name].js',                 // 输出文件名与entry键名一致
    path: path.resolve(__dirname, 'dist'), // 输出目录为项目根目录下的 dist
    clean: true,                           // 每次构建前清空dist目录
  },

  optimization: {
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          compress: {
            drop_console: true,          // 删除所有 console.* 调用（生产环境推荐）
            drop_debugger: true,
            pure_funcs: ['console.log', 'console.info', 'console.debug'], // 额外移除特定函数
          },
          mangle: true,                  // 启用变量名和函数名混淆
          format: {
            comments: false,             // 删除所有注释
          },
          ecma: 2020,                    // 支持现代JS语法
        },
        extractComments: false,          // 不提取注释到单独文件
      }),
    ],
  },

  plugins: [
    new CopyWebpackPlugin({
      patterns: [
        { from: 'src/manifest.json', to: 'manifest.json' },
        { from: 'src/popup.html', to: 'popup.html' },           // 如有popup
     //   { from: 'src/content.css', to: 'content.css' },         // 如有样式
        { from: 'src/icons', to: 'icons' },                    // 图标文件夹
       // { from: 'src/jquery.min.js', to: 'jquery.min.js' },     // 如有本地库
        // 根据需要添加其他静态文件
      ],
    }),
  ],
  // 可选：如果您的代码使用了现代语法（如async/await），无需额外babel配置
  // 因为Chrome已支持ES2020+，但如需兼容更旧版本可添加babel-loader
};