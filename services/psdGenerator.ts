
import { writePsd } from 'https://esm.sh/ag-psd';
import { ImageRegion, TextLayerInfo } from '../types';

/**
 * 将 Hex 颜色转换为 RGB 数组
 */
function hexToRgb(hex: string): [number, number, number] {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) {
    hex = hex.split('').map(s => s + s).join('');
  }
  const num = parseInt(hex, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export async function generatePSD(
  imageUrl: string, 
  regions: ImageRegion[],
  textLayers: TextLayerInfo[],
  bgColor: string = '#ffffff'
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const W = img.width;
      const H = img.height;

      // 1. 背景层
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = W;
      bgCanvas.height = H;
      const bgCtx = bgCanvas.getContext('2d');
      if (bgCtx) {
        bgCtx.fillStyle = bgColor;
        bgCtx.fillRect(0, 0, W, H);
      }

      const children: any[] = [
        {
          name: 'Layer 0: Solid Background',
          canvas: bgCanvas,
        }
      ];

      // 2. 原始底图 (作为参考)
      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = W;
      baseCanvas.height = H;
      baseCanvas.getContext('2d')?.drawImage(img, 0, 0);
      children.push({
        name: 'Layer 1: Original Artwork (Guide)',
        canvas: baseCanvas,
        opacity: 0.3,
        visible: false, // 默认隐藏，不影响编辑
      });

      // 3. 物理裁剪图层 (物体/背景元素)
      regions.forEach((region, index) => {
        const [ymin, xmin, ymax, xmax] = region.box_2d;
        const x = (xmin / 1000) * W;
        const y = (ymin / 1000) * H;
        const width = ((xmax - xmin) / 1000) * W;
        const height = ((ymax - ymin) / 1000) * H;

        if (width > 2 && height > 2) {
          const partCanvas = document.createElement('canvas');
          partCanvas.width = width;
          partCanvas.height = height;
          const pCtx = partCanvas.getContext('2d');
          if (pCtx) {
            pCtx.drawImage(img, x, y, width, height, 0, 0, width, height);
            children.push({
              name: `Element: ${region.label || 'Part ' + (index + 1)}`,
              canvas: partCanvas,
              left: Math.round(x),
              top: Math.round(y),
              opacity: 1,
              visible: true,
            });
          }
        }
      });

      // 4. 可编辑文本层 (关键功能)
      textLayers.forEach((t, index) => {
        const [ymin, xmin, ymax, xmax] = t.box_2d;
        const x = (xmin / 1000) * W;
        const y = (ymin / 1000) * H;
        const rgb = hexToRgb(t.color || '#000000');

        children.push({
          name: `Editable Text: ${t.text.substring(0, 10)}...`,
          text: {
            text: t.text,
            fontName: 'PingFangSC-Regular', // 兼容大部分系统的中文字体
            fontSize: Math.round(t.fontSize || 24),
            colors: [[rgb[0] / 255, rgb[1] / 255, rgb[2] / 255]], // ag-psd 颜色为 0-1
          },
          left: Math.round(x),
          top: Math.round(y),
          opacity: 1,
          visible: true,
        });
      });

      // 构建 PSD
      const psd = {
        width: W,
        height: H,
        children: children.reverse(), // 顶部图层优先
      };

      try {
        const buffer = writePsd(psd);
        const blob = new Blob([buffer], { type: 'application/octet-stream' });
        resolve(blob);
      } catch (err) {
        console.error("PSD Generation Error:", err);
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("图像加载失败"));
    img.src = imageUrl;
  });
}
