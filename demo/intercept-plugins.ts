import { Plugin } from 'prosemirror-state';
import { message } from 'antd';

let lastMaxLengthWarn = 0;

/** 字数上限：拦截一切使文本长度超过上限的新增/修改事务 */
export function createMaxLengthPlugin(maxChars: number): Plugin {
  return new Plugin({
    filterTransaction(tr, state) {
      if (!tr.docChanged) return true;
      const oldLen = state.doc.textContent.length;
      const newLen = tr.doc.textContent.length;
      if (newLen > maxChars && newLen > oldLen) {
        const now = Date.now();
        if (now - lastMaxLengthWarn > 800) {
          lastMaxLengthWarn = now;
          message.warning(`字数上限拦截：最多输入 ${maxChars} 个字（plugins.filterTransaction）`);
        }
        return false;
      }
      return true;
    },
  });
}

/** 禁删区域保护：禁止删除或覆盖文档中的一级标题块（标题内部输入文字允许） */
export function createProtectedHeadingPlugin(): Plugin {
  return new Plugin({
    filterTransaction(tr, state) {
      if (!tr.docChanged) return true;
      const protectedRanges: Array<[number, number]> = [];
      state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading' && node.attrs.level === 1) {
          protectedRanges.push([pos, pos + node.nodeSize]);
          return false;
        }
        return true;
      });
      if (protectedRanges.length === 0) return true;

      let blocked = false;
      for (const step of tr.steps) {
        step.getMap().forEach((oldStart, oldEnd) => {
          if (oldEnd <= oldStart) return;
          for (const [start, end] of protectedRanges) {
            if (oldStart < end && oldEnd > start) {
              blocked = true;
            }
          }
        });
        if (blocked) break;
      }
      if (blocked) {
        message.warning('禁删保护拦截：一级标题内容不可删除或整体覆盖（plugins.filterTransaction）');
        return false;
      }
      return true;
    },
  });
}

/** 快捷键劫持：拦截 Cmd/Ctrl+B 加粗快捷键 */
export function createShortcutInterceptPlugin(): Plugin {
  return new Plugin({
    props: {
      handleKeyDown(view, event) {
        if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'b') {
          event.preventDefault();
          message.info('快捷键 Mod+B 已被 plugins 劫持拦截（未执行加粗）');
          return true;
        }
        return false;
      },
    },
  });
}
