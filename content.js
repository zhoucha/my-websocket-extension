// 示例：向页面添加警报消息
//alert('来自注入脚本的问候！');

// 示例：修改DOM
const newElement = document.createElement('div');
newElement.textContent = '这是注入的内容。';
newElement.style.backgroundColor = 'yellow';
document.body.appendChild(newElement);


const script = document.createElement('script');
script.src = 'https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js';
script.onload = () => {
  console.log('远程 JS 已加载');
  // 使用 jQuery，例如：$(document).ready(() => { ... });
};
document.head.appendChild(script);


// 示例：监听事件
document.addEventListener('click', () => {
  console.log('页面被点击！');
});