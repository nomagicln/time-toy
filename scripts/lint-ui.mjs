import { readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'
import ts from 'typescript'

const controls = new Set(['button', 'input', 'textarea', 'select', 'option', 'dialog', 'details', 'summary', 'progress', 'meter'])
const files = readdirSync('src', { recursive: true }).filter(name => /\.tsx?$/.test(name))
const errors = []

for (const file of files) {
  const path = join('src', file)
  const shared = file.split(sep)[0] === 'ui'
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  function fail(node, message) {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart())
    errors.push(`${path}:${line + 1}:${character + 1} ${message}`)
  }
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText()
      if (!shared && controls.has(name)) fail(node, `请通过 src/ui 封装 <${name}>`)
      if (shared && controls.has(name) && name !== 'button' && name !== 'input') fail(node, `请使用自绘控件替代 <${name}>`)
      if (name === 'input') {
        const type = node.attributes.properties.find(prop => ts.isJsxAttribute(prop) && prop.name.getText() === 'type')
        if (!type?.initializer || !ts.isStringLiteral(type.initializer) || type.initializer.text !== 'text') {
          fail(node, '共享输入框应使用 type="text" 和合适的 inputMode')
        }
      }
    }
    if (ts.isCallExpression(node) && /^(?:(?:window|globalThis)\.)?(?:alert|confirm|prompt|location\.reload)$/.test(node.expression.getText())) {
      fail(node, '请用局部状态、行内反馈或统一弹层')
    }
    if (!shared && ts.isImportDeclaration(node) && node.moduleSpecifier.text === 'lucide-react') {
      fail(node, '请从 src/ui 引用 Icon 或 IconButton')
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`UI 约束检查通过，共 ${files.length} 个源文件`)
}
