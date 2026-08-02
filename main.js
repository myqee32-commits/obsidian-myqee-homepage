const { ItemView, Modal, Plugin, Notice, Setting, setIcon } = require('obsidian');

const VIEW_TYPE = 'myqee-research-homepage';
const DAILY_FOLDER = '1.Daily';
const BANNER_IMAGES = [
  '9.System/Assets/Images/1293302.jpg',
  '9.System/Assets/Images/996774.jpg'
];
const BANNER_QUOTES = [
  '把今天的注意力，留给真正重要的事。',
  '缓慢而坚定地，把问题想深一层。',
  '好的研究，始于一个值得追问的问题。',
  '先留下真实的思考，再整理漂亮的答案。',
  '今日的一小步，也会成为论文的一部分。'
];
const DEFAULT_QUICK_ENTRIES = [
  { name: '项目总览', path: '3.Projects/Overview/项目总览.md', icon: 'folder-kanban' },
  { name: '研究工作区', path: '2.Research/Research Hub.md', icon: 'microscope' },
  { name: '书架', path: '4.Reading/书架.md', icon: 'library' },
  { name: '观影库', path: '4.Reading/观影库.md', icon: 'film' }
];

class BannerDesignModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.draft = { ...plugin.settings };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass('myqee-design-modal');
    contentEl.createEl('h2', { text: 'Banner 设计' });
    contentEl.createDiv({ cls: 'myqee-modal-note', text: '图片使用库内相对路径，例如 9.System/Assets/Images/1293302.jpg。' });
    new Setting(contentEl).setName('壁纸路径').setDesc('可以粘贴任意库内图片路径').addText(text => text
      .setPlaceholder('9.System/Assets/Images/图片.jpg')
      .setValue(this.draft.bannerImage || BANNER_IMAGES[0])
      .onChange(value => { this.draft.bannerImage = value.trim(); }));
    new Setting(contentEl).setName('快速选择壁纸').addDropdown(dropdown => {
      BANNER_IMAGES.forEach((path, index) => dropdown.addOption(path, `内置壁纸 ${index + 1}`));
      dropdown.setValue(BANNER_IMAGES.includes(this.draft.bannerImage) ? this.draft.bannerImage : BANNER_IMAGES[0]);
      dropdown.onChange(value => { this.draft.bannerImage = value; });
    });
    new Setting(contentEl).setName('显示名言').setDesc('关闭后 Banner 只显示日期和快捷按钮').addToggle(toggle => toggle
      .setValue(this.draft.showQuote !== false)
      .onChange(value => { this.draft.showQuote = value; }));
    new Setting(contentEl).setName('自定义名言').addTextArea(text => {
      text.setPlaceholder('输入你想每天看到的一句话…').setValue(this.draft.customQuote || BANNER_QUOTES[0]);
      text.inputEl.rows = 3;
      text.onChange(value => { this.draft.customQuote = value.trim(); });
    });
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = footer.createEl('button', { cls: 'mod-cta', text: '保存设计' });
    save.onclick = async () => { await this.plugin.updateSettings(this.draft); this.close(); };
  }

  onClose() { this.contentEl.empty(); }
}

function pad(number) { return String(number).padStart(2, '0'); }
function localDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function localTime(date = new Date()) { return `${pad(date.getHours())}${pad(date.getMinutes())}`; }
function escapeRegExp(text) { return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function safeName(text) { return String(text || '').replace(/[\\/:*?"<>|]/g, '-').trim(); }
function yamlText(text) { return JSON.stringify(String(text || '')); }

class ProjectCreateModal extends Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; this.name = ''; this.description = ''; }
  onOpen() {
    const { contentEl } = this; contentEl.createEl('h2', { text: '创建项目' });
    new Setting(contentEl).setName('项目名称').addText(text => text.setPlaceholder('例如：博士论文第三章').onChange(value => { this.name = value; }));
    new Setting(contentEl).setName('项目简介').addTextArea(text => text.setPlaceholder('这个项目要解决什么问题？').onChange(value => { this.description = value; }));
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = footer.createEl('button', { cls: 'mod-cta', text: '创建项目' });
    save.onclick = async () => {
      if (!this.name.trim()) return new Notice('请输入项目名称');
      await this.plugin.createProject(this.name.trim(), this.description.trim()); this.close();
    };
  }
  onClose() { this.contentEl.empty(); }
}

class TaskCreateModal extends Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; this.title = ''; this.project = ''; this.priority = 'medium'; this.due = localDate(); }
  onOpen() {
    const { contentEl } = this; contentEl.createEl('h2', { text: '创建 Task' });
    new Setting(contentEl).setName('Task 标题').addText(text => text.setPlaceholder('需要完成的具体成果').onChange(value => { this.title = value; }));
    new Setting(contentEl).setName('所属项目').addDropdown(dropdown => {
      dropdown.addOption('', '无所属项目');
      this.app.vault.getMarkdownFiles().filter(file => file.path.startsWith('3.Projects/Active/')).forEach(file => dropdown.addOption(file.basename, file.basename));
      dropdown.onChange(value => { this.project = value; });
    });
    new Setting(contentEl).setName('优先级').addDropdown(dropdown => dropdown
      .addOption('high', '高').addOption('medium', '中').addOption('low', '低').setValue('medium')
      .onChange(value => { this.priority = value; }));
    new Setting(contentEl).setName('截止日期').addText(text => {
      text.setValue(this.due).setPlaceholder('YYYY-MM-DD').onChange(value => { this.due = value.trim(); });
      text.inputEl.type = 'date';
    });
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = footer.createEl('button', { cls: 'mod-cta', text: '创建 Task' });
    save.onclick = async () => {
      if (!this.title.trim()) return new Notice('请输入 Task 标题');
      await this.plugin.createTask(this.title.trim(), this.project, this.priority, this.due); this.close();
    };
  }
  onClose() { this.contentEl.empty(); }
}

class InboxNoteModal extends Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; this.name = ''; }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: '新建 Inbox 笔记' });
    contentEl.createDiv({ cls: 'myqee-modal-note', text: '输入名称后会直接创建并打开新笔记。' });
    let inputComponent = null;
    new Setting(contentEl).setName('笔记名称').addText(text => {
      inputComponent = text;
      text.setPlaceholder('例如：会议速记、研究问题…').onChange(value => { this.name = value; });
      text.inputEl.onkeydown = event => { if (event.key === 'Enter') create(); };
    });
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const create = async () => {
      if (!this.name.trim()) return new Notice('请输入笔记名称');
      await this.plugin.createInboxNote(this.name.trim()); this.close();
    };
    const save = footer.createEl('button', { cls: 'mod-cta', text: '创建并打开' }); save.onclick = create;
    window.setTimeout(() => inputComponent?.inputEl?.focus(), 50);
  }
  onClose() { this.contentEl.empty(); }
}

class QuickEntrySettingsModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.entries = (plugin.settings.quickEntries || DEFAULT_QUICK_ENTRIES).map(entry => ({ ...entry }));
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass('myqee-entry-settings-modal');
    contentEl.createEl('h2', { text: '自定义入口' });
    contentEl.createDiv({ cls: 'myqee-modal-note', text: '设置按钮名称和库内笔记路径；可添加、删除并调整顺序。' });
    const list = contentEl.createDiv({ cls: 'myqee-entry-editor-list' });
    const render = () => {
      list.empty();
      this.entries.forEach((entry, index) => {
        const row = list.createDiv({ cls: 'myqee-entry-editor-row' });
        const name = row.createEl('input', { attr: { type: 'text', placeholder: '按钮名称', value: entry.name || '' } });
        const path = row.createEl('input', { attr: { type: 'text', placeholder: '文件路径，例如 2.Research/Research Hub.md', value: entry.path || '' } });
        name.oninput = () => { entry.name = name.value; };
        path.oninput = () => { entry.path = path.value; };
        const up = row.createEl('button', { attr: { 'aria-label': '上移' } }); setIcon(up, 'arrow-up');
        up.onclick = () => { if (index > 0) { [this.entries[index - 1], this.entries[index]] = [this.entries[index], this.entries[index - 1]]; render(); } };
        const remove = row.createEl('button', { attr: { 'aria-label': '删除入口' } }); setIcon(remove, 'trash-2');
        remove.onclick = () => { this.entries.splice(index, 1); render(); };
      });
    };
    render();
    const add = contentEl.createEl('button', { cls: 'myqee-entry-add', text: '添加入口' });
    setIcon(add, 'plus'); add.onclick = () => { this.entries.push({ name: '', path: '', icon: 'external-link' }); render(); };
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = footer.createEl('button', { cls: 'mod-cta', text: '保存入口' });
    save.onclick = async () => {
      const entries = this.entries.map(entry => ({ name: entry.name.trim(), path: entry.path.trim(), icon: entry.icon || 'external-link' })).filter(entry => entry.name && entry.path);
      await this.plugin.saveQuickEntries(entries); this.close();
    };
  }
  onClose() { this.contentEl.empty(); }
}

class FleetingSettingsModal extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.count = Number(plugin.settings.fleetingRecentCount) || 5;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.createEl('h2', { text: '提示板设置' });
    contentEl.createDiv({ cls: 'myqee-modal-note', text: '设置提示板显示多少条最新 Fleeting 记录。' });
    new Setting(contentEl).setName('最新记录数量').setDesc('可显示 1–20 条').addSlider(slider => slider
      .setLimits(1, 20, 1).setValue(this.count).setDynamicTooltip()
      .onChange(value => { this.count = value; }));
    const footer = contentEl.createDiv({ cls: 'myqee-modal-footer' });
    const cancel = footer.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = footer.createEl('button', { cls: 'mod-cta', text: '保存设置' });
    save.onclick = async () => { await this.plugin.updateSettings({ fleetingRecentCount: this.count }); this.close(); };
  }
  onClose() { this.contentEl.empty(); }
}

class ThoughtCaptureModal extends Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; this.text = ''; this.tag = '工作'; }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass('myqee-thought-modal');
    const heading = contentEl.createDiv({ cls: 'myqee-thought-modal-heading' });
    const headingIcon = heading.createSpan(); setIcon(headingIcon, 'brain');
    const headingText = heading.createDiv();
    headingText.createEl('h2', { text: '记录想法与思考' });
    headingText.createDiv({ text: '写下此刻真正值得留下的判断、疑问或发现。' });
    const textarea = contentEl.createEl('textarea', { cls: 'myqee-thought-input', placeholder: '开始记录…' });
    textarea.oninput = () => { this.text = textarea.value; };
    textarea.onkeydown = event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') save(); };
    const footer = contentEl.createDiv({ cls: 'myqee-thought-modal-footer' });
    const tagControl = footer.createDiv({ cls: 'myqee-thought-tag-control', attr: { 'aria-label': '选择标签' } });
    setIcon(tagControl.createSpan(), 'tag');
    const tag = tagControl.createEl('select');
    ['工作', '学习', '生活'].forEach(value => tag.createEl('option', { text: value, attr: { value } }));
    tag.value = this.tag; tag.onchange = () => { this.tag = tag.value; };
    footer.createSpan({ cls: 'myqee-thought-shortcut', text: 'Ctrl + Enter 保存' });
    const buttons = footer.createDiv({ cls: 'myqee-thought-modal-buttons' });
    const cancel = buttons.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = async () => {
      if (!this.text.trim()) return new Notice('请先写下想法');
      await this.plugin.captureThought(this.text.trim(), this.tag); this.close();
    };
    const submit = buttons.createEl('button', { cls: 'mod-cta', text: '保存想法' }); submit.onclick = save;
    window.setTimeout(() => textarea.focus(), 50);
  }
  onClose() { this.contentEl.empty(); }
}

class MyqeeHomepageView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.saveTimers = new Map();
    this.fileEvent = null;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return '我的研究工作台'; }
  getIcon() { return 'layout-dashboard'; }

  async onOpen() {
    this.fileEvent = this.app.vault.on('modify', file => {
      if (file.path === this.plugin.dailyPath && !this.plugin.writing) this.renderPreservingScroll();
    });
    await this.render();
  }

  async onClose() {
    if (this.fileEvent) this.app.vault.offref(this.fileEvent);
    for (const timer of this.saveTimers.values()) window.clearTimeout(timer);
    if (this.pomodoroTicker) window.clearInterval(this.pomodoroTicker);
  }

  async renderPreservingScroll() {
    const scroller = this.contentEl.closest('.view-content') || this.contentEl;
    const pageTop = scroller.scrollTop;
    const pageLeft = scroller.scrollLeft;
    const cardScrolls = new Map(
      [...this.contentEl.querySelectorAll('.myqee-card[data-widget-id]')]
        .map(card => [card.dataset.widgetId, { top: card.scrollTop, left: card.scrollLeft }])
    );
    await this.render();
    const restore = () => {
      scroller.scrollTop = pageTop;
      scroller.scrollLeft = pageLeft;
      for (const card of this.contentEl.querySelectorAll('.myqee-card[data-widget-id]')) {
        const saved = cardScrolls.get(card.dataset.widgetId);
        if (saved) { card.scrollTop = saved.top; card.scrollLeft = saved.left; }
      }
    };
    restore();
    window.requestAnimationFrame(restore);
  }

  async render() {
    const daily = await this.plugin.ensureDaily();
    const content = await this.app.vault.read(daily);
    const root = this.contentEl;
    root.empty();
    root.addClass('myqee-homepage');
    root.toggleClass('is-lights-off', Boolean(this.plugin.settings.lightsOff));
    root.toggleClass('is-sidebar-collapsed', Boolean(this.plugin.settings.sidebarCollapsed));
    root.toggleClass('is-layout-editing', !this.plugin.settings.layoutLocked);

    this.renderHero(root, daily);
    const layoutToolbar = root.createDiv({ cls: 'myqee-layout-toolbar' });
    const layoutLock = layoutToolbar.createEl('button', { attr: { 'aria-label': this.plugin.settings.layoutLocked ? '解锁并调整卡片布局' : '锁定卡片布局' } });
    this.applyIcon(layoutLock, this.plugin.settings.layoutLocked ? 'lock-keyhole' : 'lock-keyhole-open');
    layoutToolbar.createSpan({ text: this.plugin.settings.layoutLocked ? '布局已锁定' : '拖标题排序 · 拖右边调宽 · 拖底边调高' });
    layoutLock.onclick = () => this.plugin.updateSettings({ layoutLocked: !this.plugin.settings.layoutLocked });
    const shell = root.createDiv({ cls: 'myqee-shell' });
    const sidebar = shell.createDiv({ cls: 'myqee-sidebar', attr: { 'data-layout-group': 'sidebar' } });
    const main = shell.createDiv({ cls: 'myqee-main' });
    const sidebarToggle = sidebar.createEl('button', { cls: 'myqee-sidebar-toggle', attr: { 'aria-label': this.plugin.settings.sidebarCollapsed ? '展开侧边栏' : '收起侧边栏' } });
    this.applyIcon(sidebarToggle, this.plugin.settings.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close');
    sidebarToggle.onclick = () => this.plugin.updateSettings({ sidebarCollapsed: !this.plugin.settings.sidebarCollapsed });

    await this.safeRender(sidebar, '入口', () => this.renderQuickActions(sidebar, daily));
    await this.safeRender(sidebar, '提示板', () => this.renderFleetingCard(sidebar));

    const widgets = main.createDiv({ cls: 'myqee-widget-grid', attr: { 'data-layout-group': 'main' } });
    await this.safeRender(widgets, '时间分配', () => this.renderReview(widgets, daily, content));
    await this.safeRender(widgets, '番茄钟', () => this.renderPomodoro(widgets, daily, content));
    await this.safeRender(widgets, 'Todo', () => this.renderTasks(widgets, daily, content));
    await this.safeRender(widgets, '时间安排', () => this.renderSchedule(widgets, content));
    await this.safeRender(widgets, '关联笔记', () => this.renderRelated(widgets, daily));
    this.setupWidgetLayout(sidebar, 'sidebar');
    this.setupWidgetLayout(widgets, 'main');
  }

  async safeRender(parent, label, callback) {
    try { await callback(); }
    catch (error) {
      console.error(`[Myqee Homepage] ${label}`, error);
      const card = parent.createDiv({ cls: 'myqee-card myqee-error-card' });
      card.createEl('b', { text: `${label}暂时无法显示` });
      card.createDiv({ text: String(error?.message || error) });
    }
  }

  renderHero(root, daily) {
    const hero = root.createDiv({ cls: `myqee-hero${this.plugin.settings.bannerCollapsed ? ' is-collapsed' : ''}` });
    const bannerPath = this.plugin.settings.bannerImage || BANNER_IMAGES[0];
    const banner = this.app.vault.getAbstractFileByPath(bannerPath);
    if (banner) {
      const resource = this.app.vault.getResourcePath(banner);
      hero.style.backgroundImage = `linear-gradient(110deg,rgba(30,54,43,.80),rgba(30,54,43,.25)),url("${resource}")`;
    }
    const tools = hero.createDiv({ cls: 'myqee-banner-tools' });
    this.heroTool(tools, this.plugin.settings.bannerCollapsed ? '展开 Banner' : '隐藏 Banner', this.plugin.settings.bannerCollapsed ? 'panel-top-open' : 'panel-top-close', () => this.plugin.updateSettings({ bannerCollapsed: !this.plugin.settings.bannerCollapsed }));
    this.heroTool(tools, '设计 Banner', 'settings-2', () => new BannerDesignModal(this.app, this.plugin).open());
    const overlay = hero.createDiv({ cls: 'myqee-hero-overlay' });
    overlay.createDiv({ cls: 'myqee-eyebrow', text: 'MYQEE · RESEARCH WORKSPACE' });
    if (this.plugin.settings.showQuote !== false) overlay.createEl('h1', { text: this.plugin.settings.customQuote || BANNER_QUOTES[0] });
    overlay.createDiv({ cls: 'myqee-hero-date', text: `${localDate()} · ${new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(new Date())}` });
    const actions = overlay.createDiv({ cls: 'myqee-hero-actions' });
    this.heroAction(actions, '今日日记', 'calendar-days', () => this.plugin.openFile(daily));
    this.heroAction(actions, '书籍 · 电影', 'book-open', () => this.plugin.openMediaDb());
    this.heroAction(actions, '新建 Inbox 笔记', 'file-plus-2', () => new InboxNoteModal(this.app, this.plugin).open());
    this.heroAction(actions, '记录想法与思考', 'brain', () => new ThoughtCaptureModal(this.app, this.plugin).open());
    this.heroAction(actions, '创建 Task', 'list-todo', () => new TaskCreateModal(this.app, this.plugin).open());
    this.heroAction(actions, '创建项目', 'folder-kanban', () => new ProjectCreateModal(this.app, this.plugin).open());
    this.heroAction(actions, this.plugin.settings.lightsOff ? '切换到白色主题' : '切换到黑色主题', this.plugin.settings.lightsOff ? 'sun' : 'moon', () => this.plugin.updateSettings({ lightsOff: !this.plugin.settings.lightsOff }));
  }

  heroAction(parent, label, icon, callback) {
    const button = parent.createEl('button', { cls: 'myqee-hero-button', attr: { 'aria-label': label } });
    this.applyIcon(button, icon); button.onclick = callback;
    return button;
  }

  heroTool(parent, label, icon, callback) {
    const button = parent.createEl('button', { cls: 'myqee-banner-tool', attr: { 'aria-label': label } });
    this.applyIcon(button, icon); button.onclick = callback;
  }

  renderDateCard(parent) {
    const now = new Date();
    const card = this.card(parent, '今日', 'calendar');
    const date = card.createDiv({ cls: 'myqee-big-date', text: String(now.getDate()) });
    date.setAttr('aria-label', localDate());
    card.createDiv({ cls: 'myqee-month', text: `${now.getFullYear()} 年 ${now.getMonth() + 1} 月` });
    const week = card.createDiv({ cls: 'myqee-week-strip' });
    for (let offset = -3; offset <= 3; offset++) {
      const day = new Date(now); day.setDate(now.getDate() + offset);
      const cell = week.createDiv({ cls: `myqee-week-day${offset === 0 ? ' is-today' : ''}` });
      cell.createSpan({ text: ['日','一','二','三','四','五','六'][day.getDay()] });
      cell.createEl('b', { text: String(day.getDate()) });
    }
  }

  renderQuickActions(parent, daily) {
    const card = this.card(parent, '入口', 'door-open');
    const settings = card.createEl('button', { cls: 'myqee-card-open myqee-entry-settings', attr: { 'aria-label': '自定义入口' } });
    this.applyIcon(settings, 'settings-2'); settings.onclick = () => new QuickEntrySettingsModal(this.app, this.plugin).open();
    const actions = card.createDiv({ cls: 'myqee-actions' });
    const entries = this.plugin.settings.quickEntries || DEFAULT_QUICK_ENTRIES;
    if (!entries.length) actions.createDiv({ cls: 'myqee-empty', text: '点击右上角设置你自己的入口。' });
    entries.forEach(entry => this.action(actions, entry.name, entry.icon || 'external-link', () => this.plugin.openPath(entry.path)));
  }

  renderTasks(parent, daily, content) {
    const card = this.card(parent, 'Todo', 'list-todo', 'myqee-planner-card');
    const allTasks = this.plugin.parseTasks(content).filter(task => task.displayText);
    this.taskView = this.taskView || 'all';
    const filters = card.createDiv({ cls: 'myqee-task-filters' });
    [['all', '全部'], ['planned', '今日计划'], ['focus', '今日重点']].forEach(([value, label]) => {
      const button = filters.createEl('button', { cls: this.taskView === value ? 'is-active' : '', text: label });
      button.onclick = () => { this.taskView = value; this.renderPreservingScroll(); };
    });
    const rank = { focus: 0, today: 1, later: 2 };
    const tasks = allTasks
      .filter(task => this.taskView === 'all' || (this.taskView === 'focus' ? task.tier === 'focus' : task.tier !== 'later'))
      .sort((a, b) => Number(a.done) - Number(b.done) || rank[a.tier] - rank[b.tier]);
    const planned = allTasks.filter(task => task.tier !== 'later');
    const done = planned.filter(task => task.done).length;
    card.createDiv({ cls: 'myqee-task-stat', text: `${done} / ${planned.length} 今日完成` });
    const progress = card.createDiv({ cls: 'myqee-progress' });
    progress.createDiv({ cls: 'myqee-progress-value', attr: { style: `width:${planned.length ? done / planned.length * 100 : 0}%` } });
    const list = card.createDiv({ cls: 'myqee-task-list' });
    if (!tasks.length) list.createDiv({ cls: 'myqee-empty', text: this.taskView === 'all' ? '先把脑中的事情全部倒出来。' : '这个视图还没有 Todo。' });
    tasks.forEach(task => {
      const row = list.createDiv({ cls: `myqee-task is-tier-${task.tier}${task.done ? ' is-done' : ''}` });
      row.draggable = !task.done;
      row.ondragstart = event => {
        event.dataTransfer.setData('text/myqee-task-line', task.line);
        event.dataTransfer.effectAllowed = 'move';
        row.addClass('is-dragging');
      };
      row.ondragend = () => row.removeClass('is-dragging');
      const check = row.createEl('input', { attr: { type: 'checkbox' } }); check.checked = task.done;
      const input = row.createEl('input', { cls: 'myqee-task-input', attr: { type: 'text', value: task.displayText } });
      check.onchange = () => this.plugin.replaceExactLine(task.line, task.line.replace(/- \[[ xX]\]/, check.checked ? '- [x]' : '- [ ]'));
      input.onchange = () => this.plugin.updateTaskMeta(task.line, { title: input.value.trim() });
      const controls = row.createDiv({ cls: 'myqee-task-controls' });
      const indicators = controls.createDiv({ cls: 'myqee-task-indicators' });
      indicators.createSpan({ cls: `myqee-category-dot is-${task.category}`, attr: { title: task.category, 'aria-label': `分类：${task.category}` } });
      const tierIndicator = indicators.createSpan({ cls: `myqee-tier-icon is-${task.tier}`, attr: { title: ({ later: '稍后', today: '今日完成', focus: '今日重点' })[task.tier] || '稍后' } });
      this.applyIcon(tierIndicator, ({ later: 'clock-3', today: 'circle-check', focus: 'star' })[task.tier] || 'clock-3');
      if (task.period) indicators.createSpan({ cls: 'myqee-period-mini', text: ({ morning: '上', afternoon: '下', evening: '晚' })[task.period], attr: { title: this.plugin.periodLabel(task.period) } });
      const meta = controls.createEl('details', { cls: 'myqee-task-meta' });
      const summary = meta.createEl('summary', { attr: { 'aria-label': '调整任务分类和档位', title: '调整任务' } });
      this.applyIcon(summary, 'sliders-horizontal');
      const popover = meta.createDiv({ cls: 'myqee-task-popover' });
      const categoryRow = popover.createDiv({ cls: 'myqee-task-popover-row' });
      categoryRow.createSpan({ text: '分类' });
      const category = categoryRow.createEl('select', { cls: `myqee-task-select is-${task.category}`, attr: { 'aria-label': `分类：${task.category}` } });
      ['工作', '学习', '生活'].forEach(value => category.createEl('option', { text: value, attr: { value } }));
      category.value = task.category;
      category.onchange = () => this.plugin.updateTaskMeta(task.line, { category: category.value });
      const tierLabel = ({ later: '稍后', today: '今天', focus: '重点' })[task.tier] || '稍后';
      const tierRow = popover.createDiv({ cls: 'myqee-task-popover-row' });
      tierRow.createSpan({ text: '档位' });
      const tier = tierRow.createEl('select', { cls: `myqee-task-select is-tier-${task.tier}`, attr: { 'aria-label': `档位：${tierLabel}` } });
      [['later', '稍后'], ['today', '今日完成'], ['focus', '今日重点']].forEach(([value, label]) => tier.createEl('option', { text: label, attr: { value } }));
      tier.value = task.tier;
      tier.onchange = () => this.plugin.updateTaskMeta(task.line, { tier: tier.value });
      meta.onpointerdown = event => event.stopPropagation();
      const deleteButton = controls.createEl('button', { cls: 'myqee-task-tool myqee-delete-task', attr: { 'aria-label': '删除任务（再次点击确认）' } });
      this.applyIcon(deleteButton, 'trash-2');
      let deleteArmed = false;
      deleteButton.onclick = () => {
        if (!deleteArmed) {
          deleteArmed = true;
          deleteButton.addClass('is-armed');
          deleteButton.setAttr('aria-label', '再次点击确认删除');
          window.setTimeout(() => { deleteArmed = false; deleteButton.removeClass('is-armed'); }, 2400);
          return;
        }
        this.plugin.deleteExactLine(task.line);
      };
    });
    const add = card.createDiv({ cls: 'myqee-add-row' });
    const category = add.createEl('select', { cls: 'myqee-add-select' });
    category.createEl('option', { text: '工作', attr: { value: '工作' } });
    category.createEl('option', { text: '学习', attr: { value: '学习' } });
    category.createEl('option', { text: '生活', attr: { value: '生活' } });
    const tier = add.createEl('select', { cls: 'myqee-add-select' });
    tier.createEl('option', { text: '稍后', attr: { value: 'later', selected: 'selected' } });
    tier.createEl('option', { text: '今日完成', attr: { value: 'today' } });
    tier.createEl('option', { text: '今日重点', attr: { value: 'focus' } });
    const input = add.createEl('input', { attr: { type: 'text', placeholder: '清空脑袋：想到什么就先写下来…' } });
    const button = add.createEl('button', { text: '添加' }); this.applyIcon(button, 'plus');
    const submit = async () => {
      if (!input.value.trim()) return;
      await this.plugin.addDailyTask(input.value.trim(), category.value, tier.value);
      input.value = '';
    };
    button.onclick = submit; input.onkeydown = event => { if (event.key === 'Enter') submit(); };
  }

  renderSchedule(parent, content) {
    const card = this.card(parent, '时间安排', 'calendar-range', 'myqee-planner-card myqee-schedule-card');
    const tasks = this.plugin.parseTasks(content).filter(task => !task.done && task.displayText);
    const grid = card.createDiv({ cls: 'myqee-schedule-grid' });
    const logs = this.plugin.parsePomodoroLogs(content);
    this.scheduleTimers = new Map();
    [['morning', '上午', 'sunrise'], ['afternoon', '下午', 'sun'], ['evening', '晚上', 'moon-star']].forEach(([period, label, icon]) => {
      const slot = grid.createDiv({ cls: `myqee-time-slot is-${period}` });
      const heading = slot.createDiv({ cls: 'myqee-slot-heading' });
      const headingIcon = heading.createSpan(); this.applyIcon(headingIcon, icon);
      heading.createEl('b', { text: label });
      const minutes = logs.filter(log => log.period === period).reduce((sum, log) => sum + log.minutes, 0);
      heading.createSpan({ text: `${minutes} 分钟` });
      const body = slot.createDiv({ cls: 'myqee-slot-body' });
      const assigned = tasks.filter(task => task.period === period);
      if (!assigned.length) body.createSpan({ cls: 'myqee-slot-empty', text: '拖入 Todo' });
      assigned.forEach(task => {
        const item = body.createDiv({ cls: `myqee-slot-task is-${task.category}` });
        item.createSpan({ text: task.displayText });
        const taskMinutes = logs.filter(log => log.title === task.displayText && log.period === period).reduce((sum, log) => sum + log.minutes, 0);
        const duration = item.createEl('b', { text: taskMinutes ? `${taskMinutes}m` : '' });
        this.scheduleTimers.set(`${task.displayText}|${period}`, { element: duration, baseSeconds: taskMinutes * 60 });
        item.draggable = true;
        item.ondragstart = event => event.dataTransfer.setData('text/myqee-task-line', task.line);
        item.onclick = () => { this.plugin.selectPomodoroTask(task); this.renderPreservingScroll(); };
        const remove = item.createEl('button', { attr: { 'aria-label': '从这个时间段移除' } });
        this.applyIcon(remove, 'x');
        remove.onclick = event => { event.stopPropagation(); this.plugin.updateTaskMeta(task.line, { period: '' }); };
      });
      slot.ondragover = event => { event.preventDefault(); slot.addClass('is-over'); };
      slot.ondragleave = () => slot.removeClass('is-over');
      slot.ondrop = async event => {
        event.preventDefault(); slot.removeClass('is-over');
        const line = event.dataTransfer.getData('text/myqee-task-line');
        if (line) await this.plugin.updateTaskMeta(line, { period });
      };
    });
    this.updateLiveScheduleTime();
  }

  updateLiveScheduleTime() {
    if (!this.scheduleTimers) return;
    this.scheduleTimers.forEach(({ element, baseSeconds }, key) => {
      let seconds = baseSeconds;
      if (`${this.plugin.pomodoro.title}|${this.plugin.pomodoro.period}` === key) seconds += this.plugin.pomodoroElapsedSeconds();
      element.setText(seconds ? `${Math.floor(seconds / 60)}:${pad(seconds % 60)}` : '');
    });
  }

  async renderFleetingCard(parent) {
    const card = this.card(parent, '提示板', 'lightbulb', 'myqee-fleeting-card');
    const file = await this.plugin.ensureFleeting();
    const content = await this.app.vault.read(file);
    const header = card.querySelector('.myqee-card-header');
    const tools = header.createDiv({ cls: 'myqee-fleeting-tools' });
    const settings = tools.createEl('button', { attr: { 'aria-label': '设置显示条数' } });
    this.applyIcon(settings, 'settings-2');
    settings.onclick = event => { event.stopPropagation(); new FleetingSettingsModal(this.app, this.plugin).open(); };
    const open = tools.createEl('button', { attr: { 'aria-label': '打开 Fleeting 收集箱' } });
    this.applyIcon(open, 'external-link'); open.onclick = event => { event.stopPropagation(); this.plugin.openFile(file); };
    const count = Math.min(20, Math.max(1, Number(this.plugin.settings.fleetingRecentCount) || 5));
    const recent = content.split(/\r?\n/).filter(line => /^-\s+\S/.test(line)).slice(-count).reverse();
    const list = card.createDiv({ cls: 'myqee-fleeting-recent' });
    if (!recent.length) list.createDiv({ cls: 'myqee-empty', text: '还没有 Fleeting 记录。' });
    else recent.forEach(line => {
      const value = line.replace(/^-\s+/, '');
      const match = value.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s*·\s*(.*)$/);
      const item = list.createDiv({ cls: 'myqee-fleeting-item' });
      item.createSpan({ cls: 'myqee-fleeting-dot' });
      item.createSpan({ cls: 'myqee-fleeting-text', text: match ? match[3] : value });
      if (match) item.createSpan({ cls: 'myqee-fleeting-time', text: match[1] === localDate() ? match[2] : `${Number(match[1].slice(5, 7))}/${Number(match[1].slice(8, 10))}` });
    });
    const quick = card.createDiv({ cls: 'myqee-fleeting-quick' });
    const input = quick.createEl('input', { attr: { type: 'text', placeholder: '＋ 灵感' } });
    const save = quick.createEl('button', { attr: { 'aria-label': '保存灵感到 Fleeting' } });
    this.applyIcon(save, 'plus');
    const submit = async () => {
      const value = input.value.trim();
      if (!value) return;
      save.disabled = true;
      await this.plugin.captureFleeting(value);
      input.value = ''; save.disabled = false;
    };
    save.onclick = submit;
    input.onkeydown = event => { if (event.key === 'Enter') submit(); };
  }

  renderPomodoro(parent, daily, content) {
    if (this.pomodoroTicker) window.clearInterval(this.pomodoroTicker);
    const panel = this.card(parent, '专注番茄钟', 'timer', 'myqee-pomodoro-card');
    const timer = panel.createDiv({ cls: 'myqee-pomodoro-time' });
    const card = panel.createDiv({ cls: 'myqee-todo-pomodoro-body' });
    const tasks = this.plugin.parseTasks(content).filter(task => !task.done && task.displayText).sort((a, b) => ({ focus: 0, today: 1, later: 2 })[a.tier] - ({ focus: 0, today: 1, later: 2 })[b.tier]);
    const taskSelect = card.createEl('select', { cls: 'myqee-pomodoro-activity' });
    taskSelect.createEl('option', { text: '选择要专注的 Todo…', attr: { value: '' } });
    tasks.forEach((task, index) => taskSelect.createEl('option', { text: `${task.displayText} · ${task.category}`, attr: { value: String(index) } }));
    taskSelect.createEl('option', { text: '＋ 自定义任务', attr: { value: 'custom' } });
    const selectedIndex = tasks.findIndex(task => task.displayText === this.plugin.pomodoro.title && task.category === this.plugin.pomodoro.category);
    taskSelect.value = this.plugin.pomodoro.custom ? 'custom' : selectedIndex >= 0 ? String(selectedIndex) : '';
    const custom = card.createDiv({ cls: `myqee-pomodoro-custom${this.plugin.pomodoro.custom ? ' is-open' : ''}` });
    const customTitle = custom.createEl('input', { attr: { type: 'text', placeholder: '自定义任务名称' } });
    customTitle.value = this.plugin.pomodoro.custom ? this.plugin.pomodoro.title : '';
    const customCategory = custom.createEl('select');
    ['工作', '学习', '生活'].forEach(value => customCategory.createEl('option', { text: value, attr: { value } }));
    customCategory.value = this.plugin.pomodoro.category || '学习';
    taskSelect.onchange = () => {
      if (!taskSelect.value) {
        this.plugin.pomodoro.title = ''; this.plugin.pomodoro.line = ''; this.plugin.pomodoro.custom = false; custom.removeClass('is-open');
      } else if (taskSelect.value === 'custom') {
        this.plugin.pomodoro.line = ''; this.plugin.pomodoro.custom = true; custom.addClass('is-open'); customTitle.focus();
      } else {
        this.plugin.pomodoro.custom = false; custom.removeClass('is-open');
        const task = tasks[Number(taskSelect.value)]; if (task) this.plugin.selectPomodoroTask(task);
      }
    };
    customTitle.onchange = () => { this.plugin.pomodoro.title = customTitle.value.trim(); };
    customCategory.onchange = () => { this.plugin.pomodoro.category = customCategory.value; };
    const duration = card.createEl('select', { cls: 'myqee-pomodoro-duration' });
    [[25, '25 分钟'], [50, '50 分钟']].forEach(([minutes, label]) => duration.createEl('option', { text: label, attr: { value: String(minutes) } }));
    duration.value = String(this.plugin.pomodoro.duration / 60);
    duration.onchange = () => this.plugin.setPomodoroDuration(Number(duration.value));
    const controls = card.createDiv({ cls: 'myqee-pomodoro-controls' });
    const start = controls.createEl('button', { attr: { 'aria-label': '开始或暂停番茄钟' } });
    const stop = controls.createEl('button', { attr: { 'aria-label': '停止并保存本次用时' } });
    const reset = controls.createEl('button', { attr: { 'aria-label': '重置番茄钟' } });
    this.applyIcon(stop, 'square');
    this.applyIcon(reset, 'rotate-ccw');
    const update = async () => {
      const remaining = this.plugin.pomodoroRemaining();
      timer.setText(`${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`);
      start.empty(); this.applyIcon(start, this.plugin.pomodoro.running ? 'pause' : 'play');
      this.updateLiveScheduleTime();
      if (remaining <= 0 && this.plugin.pomodoro.running) await this.plugin.completePomodoro(daily);
    };
    start.onclick = async () => {
      if (this.plugin.pomodoro.custom) { this.plugin.pomodoro.title = customTitle.value.trim(); this.plugin.pomodoro.category = customCategory.value; }
      if (!this.plugin.pomodoro.title) return new Notice('请先选择一个 Todo 或输入自定义任务');
      if (this.plugin.pomodoro.line && !this.plugin.pomodoro.running) {
        const selected = this.plugin.parseTasks(await this.app.vault.read(daily)).find(task => task.line === this.plugin.pomodoro.line);
        if (selected && !selected.period) await this.plugin.updateTaskMeta(selected.line, { period: this.plugin.pomodoro.period });
      }
      this.plugin.togglePomodoro(); update();
    };
    stop.onclick = () => this.plugin.stopPomodoro(daily);
    reset.onclick = () => { this.plugin.resetPomodoro(); update(); };
    update();
    this.pomodoroTicker = window.setInterval(update, 1000);
  }

  renderReview(parent, daily, content) {
    const card = this.card(parent, '今日时间分配', 'chart-no-axes-column-increasing', 'myqee-review-card');
    const fm = this.app.metadataCache.getFileCache(daily)?.frontmatter || {};
    const legacyWork = Number(fm['工作学习分钟']) || 0;
    const values = [['工作', (Number(fm['工作分钟']) || 0) + legacyWork, 'work'], ['学习', Number(fm['学习分钟']) || 0, 'study'], ['生活', Number(fm['生活分钟']) || 0, 'life']];
    const total = values.reduce((sum, item) => sum + item[1], 0);
    const chart = card.createDiv({ cls: 'myqee-review-chart' });
    values.forEach(([label, minutes, kind]) => {
      const row = chart.createDiv({ cls: 'myqee-review-row' });
      row.createSpan({ text: label });
      const track = row.createDiv({ cls: 'myqee-review-track' });
      track.createDiv({ cls: `myqee-review-value is-${kind}`, attr: { style: `width:${total ? minutes / total * 100 : 0}%` } });
      row.createEl('b', { text: `${minutes}m` });
    });
    card.createDiv({ cls: 'myqee-review-summary', text: `专注 ${Number(fm['专注分钟']) || 0} 分钟 · ${Number(fm['番茄数']) || 0} 个番茄` });
    const start = new Date(`${localDate()}T00:00:00`).getTime();
    const end = start + 86400000;
    const notes = this.app.vault.getMarkdownFiles().filter(file => file.path !== daily.path && file.stat.ctime >= start && file.stat.ctime < end).length;
    const todos = this.plugin.parseTasks(content).filter(task => !task.done).length;
    const thoughtCount = Array.isArray(fm.thoughts) ? fm.thoughts.length : 0;
    const stats = card.createDiv({ cls: 'myqee-daily-stats' });
    [['file-text', '笔记', notes], ['circle-check-big', '待办', todos], ['brain', '想法', thoughtCount]].forEach(([icon, label, value]) => {
      const item = stats.createDiv({ cls: 'myqee-daily-stat', attr: { 'aria-label': `今日${label} ${value}` } });
      this.applyIcon(item.createSpan(), icon);
      item.createEl('b', { text: String(value) });
      item.createSpan({ text: label });
    });
  }

  renderEditorCard(parent, daily, content, heading, title, icon, placeholder) {
    const card = this.card(parent, title, icon, 'myqee-editor-card');
    const textarea = card.createEl('textarea', { placeholder });
    textarea.value = this.plugin.sectionBody(content, heading).trim();
    const status = card.createDiv({ cls: 'myqee-save-status', text: '修改后自动保存到今日日记' });
    textarea.oninput = () => {
      status.setText('正在输入…');
      window.clearTimeout(this.saveTimers.get(heading));
      this.saveTimers.set(heading, window.setTimeout(async () => {
        const compact = this.plugin.normalizeSectionBody(textarea.value);
        await this.plugin.setSection(heading, compact);
        if (textarea.value !== compact) textarea.value = compact;
        status.setText(`已同步 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`);
      }, 650));
    };
    const open = card.createEl('button', { cls: 'myqee-card-open', attr: { 'aria-label': '在日记中打开' } });
    this.applyIcon(open, 'external-link'); open.onclick = () => this.plugin.openFile(daily);
  }

  async renderRelated(parent, daily) {
    const card = this.card(parent, '当日关联笔记', 'network', 'myqee-wide-card');
    const links = new Map();
    const resolved = this.app.metadataCache.resolvedLinks;
    for (const [source, targets] of Object.entries(resolved)) {
      if (targets[daily.path]) links.set(source, this.app.vault.getAbstractFileByPath(source));
    }
    const start = new Date(`${localDate()}T00:00:00`).getTime();
    const end = start + 86400000;
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (file.path !== daily.path && file.stat.ctime >= start && file.stat.ctime < end) links.set(file.path, file);
    }
    const list = card.createDiv({ cls: 'myqee-related' });
    const files = [...links.values()].filter(Boolean).sort((a,b) => b.stat.mtime - a.stat.mtime).slice(0, 10);
    if (!files.length) list.createDiv({ cls: 'myqee-empty', text: '今天创建或关联的笔记会出现在这里。' });
    files.forEach(file => {
      const item = list.createEl('button', { cls: 'myqee-related-item' });
      this.applyIcon(item, 'file-text'); item.createSpan({ text: file.basename });
      item.onclick = () => this.plugin.openFile(file);
    });
  }

  async renderRecent(parent) {
    const card = this.card(parent, '最近编辑', 'history');
    const files = this.app.vault.getMarkdownFiles().sort((a,b) => b.stat.mtime - a.stat.mtime).slice(0, 5);
    files.forEach(file => {
      const item = card.createEl('button', { cls: 'myqee-recent-item' });
      this.applyIcon(item, 'file-text'); item.createSpan({ text: file.basename });
      item.onclick = () => this.plugin.openFile(file);
    });
  }

  setupWidgetLayout(container, group) {
    const cards = [...container.children].filter(element => element.hasClass?.('myqee-card'));
    const savedOrder = this.plugin.settings.widgetOrder?.[group] || [];
    cards.sort((a, b) => {
      const ai = savedOrder.indexOf(a.dataset.widgetId); const bi = savedOrder.indexOf(b.dataset.widgetId);
      return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
    }).forEach(card => container.appendChild(card));
    const locked = this.plugin.settings.layoutLocked !== false;
    const defaultWidths = { '今日时间分配': 48, '灵感速记': 48, 'Todo': 55, '时间安排': 42, '关联笔记': 100, '当日关联笔记': 100 };
    cards.forEach(card => {
      const id = card.dataset.widgetId;
      if (group === 'main') {
        const width = Number(this.plugin.settings.widgetWidths?.[id]) || defaultWidths[id] || 48;
        card.style.setProperty('--myqee-widget-width', `${Math.min(100, Math.max(30, width))}%`);
      }
      const savedHeight = Number(this.plugin.settings.widgetHeights?.[id]) || 0;
      if (savedHeight) { card.style.setProperty('height', `${savedHeight}px`); card.addClass('is-custom-height'); }
      const header = card.querySelector('.myqee-card-header');
      if (!locked && header) {
        header.draggable = true;
        header.ondragstart = event => {
          event.dataTransfer.setData('text/myqee-widget', id);
          event.dataTransfer.effectAllowed = 'move';
          card.addClass('is-widget-dragging');
        };
        header.ondragend = () => card.removeClass('is-widget-dragging');
        card.ondragover = event => { if (event.dataTransfer.types.includes('text/myqee-widget')) event.preventDefault(); };
        card.ondrop = event => {
          const sourceId = event.dataTransfer.getData('text/myqee-widget');
          const source = [...container.children].find(element => element.dataset?.widgetId === sourceId);
          if (!source || source === card) return;
          event.preventDefault();
          const box = card.getBoundingClientRect();
          const middleBand = event.clientY > box.top + box.height * .35 && event.clientY < box.bottom - box.height * .35;
          const before = middleBand ? event.clientX < box.left + box.width / 2 : event.clientY < box.top + box.height / 2;
          container.insertBefore(source, before ? card : card.nextSibling);
          this.plugin.saveWidgetOrder(group, [...container.children].filter(element => element.dataset?.widgetId).map(element => element.dataset.widgetId));
        };
        if (group === 'main') {
          const widthHandle = card.createDiv({ cls: 'myqee-resize-handle is-width', attr: { 'aria-label': '横向拖动调节宽度' } });
          widthHandle.onpointerdown = event => {
            event.preventDefault(); event.stopPropagation();
            const startX = event.clientX;
            const startWidth = card.getBoundingClientRect().width;
            const containerWidth = container.getBoundingClientRect().width;
            card.addClass('is-resizing');
            const move = moveEvent => {
              const width = Math.min(100, Math.max(30, (startWidth + moveEvent.clientX - startX) / containerWidth * 100));
              card.style.setProperty('--myqee-widget-width', `${width}%`);
              card.dataset.pendingWidth = String(width);
            };
            const stop = () => {
              window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop);
              card.removeClass('is-resizing');
              if (card.dataset.pendingWidth) this.plugin.saveWidgetWidth(id, Math.round(Number(card.dataset.pendingWidth)));
              delete card.dataset.pendingWidth;
            };
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop, { once: true });
          };
        }
        const heightHandle = card.createDiv({ cls: 'myqee-resize-handle is-height', attr: { 'aria-label': '上下拖动调节高度' } });
        heightHandle.onpointerdown = event => {
          event.preventDefault(); event.stopPropagation();
          const startY = event.clientY;
          const startHeight = card.getBoundingClientRect().height;
          card.addClass('is-resizing', 'is-custom-height');
          const move = moveEvent => { card.style.setProperty('height', `${Math.max(160, startHeight + moveEvent.clientY - startY)}px`); };
          const stop = () => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop);
            card.removeClass('is-resizing'); this.plugin.saveWidgetHeight(id, Math.round(card.getBoundingClientRect().height));
          };
          window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop, { once: true });
        };
      }
    });
  }

  card(parent, title, icon, extra = '') {
    const card = parent.createDiv({ cls: `myqee-card ${extra}` });
    card.dataset.widgetId = title;
    const header = card.createDiv({ cls: 'myqee-card-header' });
    const iconEl = header.createSpan({ cls: 'myqee-card-icon' }); this.applyIcon(iconEl, icon);
    header.createEl('h2', { text: title });
    return card;
  }
  action(parent, label, icon, callback) {
    const button = parent.createEl('button', { cls: 'myqee-action' }); this.applyIcon(button, icon); button.createSpan({ text: label }); button.onclick = callback;
  }
  applyIcon(element, name) { setIcon(element, name); }
}

module.exports = class MyqeeHomepagePlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({ bannerImage: BANNER_IMAGES[0], customQuote: BANNER_QUOTES[0], showQuote: true, bannerCollapsed: false, sidebarCollapsed: false, layoutLocked: true, widgetOrder: {}, widgetWidths: {}, widgetHeights: {}, quickEntries: DEFAULT_QUICK_ENTRIES, reminderText: '', fleetingRecentCount: 5, lightsOff: false }, await this.loadData());
    if (!this.settings.workspaceV6Migrated) {
      const previous = this.settings.widgetOrder?.main || [];
      const remaining = previous.filter(id => !['提示板', '灵感速记', '想法与思考'].includes(id));
      this.settings.widgetOrder = { ...(this.settings.widgetOrder || {}), main: ['提示板', '灵感速记', ...remaining] };
      this.settings.widgetWidths = { '提示板': 48, '灵感速记': 48, 'Todo': 48, '时间安排': 48, '当日关联笔记': 100, ...(this.settings.widgetWidths || {}) };
      this.settings.workspaceV6Migrated = true;
      await this.saveData(this.settings);
    }
    if (!this.settings.workspaceV8Migrated) {
      this.settings.widgetOrder = {
        ...(this.settings.widgetOrder || {}),
        sidebar: ['入口', '提示板'],
        main: ['今日时间分配', '专注番茄钟', 'Todo', '时间安排', '当日关联笔记']
      };
      this.settings.widgetWidths = { '今日时间分配': 48, '专注番茄钟': 48, 'Todo': 55, '时间安排': 42, '当日关联笔记': 100, ...(this.settings.widgetWidths || {}) };
      this.settings.widgetHeights = this.settings.widgetHeights || {};
      this.settings.quickEntries = (this.settings.quickEntries || DEFAULT_QUICK_ENTRIES).filter(entry => entry.name !== '收集箱' && entry.path !== '0.Inbox/0-fleeting.md');
      this.settings.workspaceV8Migrated = true;
      await this.saveData(this.settings);
    }
    this.applyObsidianTheme();
    this.dailyPath = `${DAILY_FOLDER}/${localDate()}.md`;
    this.writing = false;
    this.pomodoro = { duration: 25 * 60, remaining: 25 * 60, running: false, endAt: 0, title: '', category: '学习', period: '', line: '', custom: false };
    this.registerView(VIEW_TYPE, leaf => new MyqeeHomepageView(leaf, this));
    this.addRibbonIcon('layout-dashboard', '打开我的研究工作台', () => this.activateView());
    this.addCommand({ id: 'open-myqee-homepage', name: '打开我的研究工作台', callback: () => this.activateView() });
    this.app.workspace.onLayoutReady(() => window.setTimeout(() => this.activateView(), 400));
  }

  onunload() { this.app.workspace.detachLeavesOfType(VIEW_TYPE); }

  async activateView() {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    this.app.workspace.revealLeaf(leaf);
  }

  async updateSettings(patch) {
    Object.assign(this.settings, patch);
    await this.saveData(this.settings);
    this.applyObsidianTheme();
    await this.refreshViews();
  }

  async saveWidgetOrder(group, order) {
    this.settings.widgetOrder = { ...(this.settings.widgetOrder || {}), [group]: order };
    await this.saveData(this.settings);
  }

  async saveWidgetWidth(id, width) {
    this.settings.widgetWidths = { ...(this.settings.widgetWidths || {}), [id]: width };
    await this.saveData(this.settings);
  }

  async saveWidgetHeight(id, height) {
    this.settings.widgetHeights = { ...(this.settings.widgetHeights || {}), [id]: height };
    await this.saveData(this.settings);
  }

  async saveQuickEntries(entries) {
    this.settings.quickEntries = entries;
    await this.saveData(this.settings);
    await this.refreshViews();
  }

  async saveReminder(text) {
    this.settings.reminderText = text;
    await this.saveData(this.settings);
  }

  applyObsidianTheme() {
    document.body.toggleClass('theme-dark', Boolean(this.settings.lightsOff));
    document.body.toggleClass('theme-light', !this.settings.lightsOff);
  }

  async openMediaDb() {
    const opened = this.app.commands.executeCommandById('obsidian-media-db-plugin:open-media-db-search-modal');
    if (!opened) new Notice('Media DB 未启用，或搜索命令不可用');
  }

  async uniquePath(folder, baseName) {
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    let path = `${folder}/${safeName(baseName)}.md`; let number = 2;
    while (this.app.vault.getAbstractFileByPath(path)) path = `${folder}/${safeName(baseName)}-${number++}.md`;
    return path;
  }

  async createProject(name, description) {
    const path = await this.uniquePath('3.Projects/Active', name);
    const body = `---\nproject: ${yamlText(name)}\ntype: main-project\npriority: high\nstatus:\n  - 进行中\ntags:\n  - project\ndescription: ${yamlText(description)}\nstart-date: ${localDate()}\nend-date:\n---\n\n# ${name}\n\n> [!abstract] 项目目标\n> ${description || '补充这个项目希望取得的具体成果。'}\n\n## 下一步行动\n\n- [ ] \n\n## Task 执行表\n\n\`\`\`dataview\nTABLE priority AS "优先级", due AS "截止", status AS "状态"\nFROM "3.Projects/Tasks"\nWHERE project = ${yamlText(name)}\nSORT due ASC\n\`\`\`\n\n## 项目资料\n\n- \n\n## 项目记录\n\n`;
    const file = await this.app.vault.create(path, body); new Notice(`项目已创建：${name}`); await this.openFile(file);
  }

  async createTask(title, project, priority, due) {
    const path = await this.uniquePath('3.Projects/Tasks', `${localDate()}-${title}`);
    const body = `---\nproject: ${yamlText(project)}\ntype: task\ndate: ${localDate()}\ndue: ${due || localDate()}\npriority: ${priority}\nstatus:\n  - 进行中\ntags:\n  - task\ncompletion: 0\n---\n\n# ${title}\n\n> [!todo] 预期成果\n> 清楚描述完成标准。\n\n## 任务列表\n\n- [ ] ${title} [due:: ${due || localDate()}] [priority:: ${priority}]\n\n## 相关资料\n\n- 所属项目：${project ? `[[3.Projects/Active/${project}]]` : '无'}\n\n## 工作记录\n\n- ${localDate()} · 创建 Task\n\n## 完成复盘\n\n- **完成结果：**\n- **遇到的问题：**\n- **下一步：**\n`;
    const file = await this.app.vault.create(path, body); new Notice(`Task 已创建：${title}`); await this.openFile(file);
  }

  async captureFleeting(text) {
    const file = await this.ensureFleeting();
    const content = await this.app.vault.read(file);
    const stamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    await this.app.vault.modify(file, `${content.trimEnd()}\n- ${localDate()} ${stamp} · ${text}\n`);
    new Notice('灵感已保存到 0.Inbox/0-fleeting');
    await this.refreshViews();
  }

  async ensureFleeting() {
    const path = '0.Inbox/0-fleeting.md';
    let file = this.app.vault.getAbstractFileByPath(path);
    if (!file) file = await this.app.vault.create(path, '# Fleeting Notes\n\n');
    return file;
  }

  async createInboxNote(name) {
    const path = await this.uniquePath('0.Inbox', name);
    const file = await this.app.vault.create(path, '');
    await this.openFile(file);
  }

  async captureThought(text, tag) {
    const stamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const thoughtId = `thought-${localDate().replace(/-/g, '')}-${stamp.replace(':', '')}-${Date.now().toString(36).slice(-4)}`;
    const daily = await this.ensureDaily();
    await this.app.fileManager.processFrontMatter(daily, frontmatter => {
      if (!Array.isArray(frontmatter.thoughts)) frontmatter.thoughts = [];
      frontmatter.thoughts.push({ id: thoughtId, time: stamp, text, tag });
    });
    await this.refreshViews();
    new Notice('想法已写入今日日记');
  }

  periodLabel(period) { return ({ morning: '上午', afternoon: '下午', evening: '晚上' })[period] || ''; }
  currentPeriod() { const hour = new Date().getHours(); return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'; }

  selectPomodoroTask(task) {
    this.pomodoro.title = task.displayText;
    this.pomodoro.category = task.category;
    this.pomodoro.period = task.period || this.currentPeriod();
    this.pomodoro.line = task.line;
    this.pomodoro.custom = false;
  }

  setPomodoroDuration(minutes) {
    if (this.pomodoro.running) return new Notice('请先暂停番茄钟再修改时长');
    this.pomodoro.duration = minutes * 60;
    this.pomodoro.remaining = this.pomodoro.duration;
  }

  pomodoroRemaining() {
    if (!this.pomodoro.running) return Math.max(0, this.pomodoro.remaining);
    return Math.max(0, Math.ceil((this.pomodoro.endAt - Date.now()) / 1000));
  }

  pomodoroElapsedSeconds() {
    return Math.max(0, this.pomodoro.duration - this.pomodoroRemaining());
  }

  togglePomodoro() {
    if (this.pomodoro.running) {
      this.pomodoro.remaining = this.pomodoroRemaining();
      this.pomodoro.running = false;
    } else {
      if (this.pomodoro.remaining <= 0) this.pomodoro.remaining = this.pomodoro.duration;
      this.pomodoro.endAt = Date.now() + this.pomodoro.remaining * 1000;
      this.pomodoro.running = true;
    }
  }

  resetPomodoro() {
    this.pomodoro.running = false;
    this.pomodoro.remaining = this.pomodoro.duration;
    this.pomodoro.endAt = 0;
  }

  async completePomodoro(daily) {
    const title = this.pomodoro.title;
    const category = this.pomodoro.category || '学习';
    const period = this.pomodoro.period || this.currentPeriod();
    const minutes = Math.round(this.pomodoro.duration / 60);
    this.resetPomodoro();
    await this.recordPomodoro(daily, title, category, period, minutes);
  }

  async stopPomodoro(daily) {
    const seconds = this.pomodoroElapsedSeconds();
    if (seconds < 30) return new Notice('专注不足 30 秒，本次没有写入记录');
    const title = this.pomodoro.title;
    const category = this.pomodoro.category || '学习';
    const period = this.pomodoro.period || this.currentPeriod();
    const minutes = Math.max(1, Math.round(seconds / 60));
    this.resetPomodoro();
    await this.recordPomodoro(daily, title, category, period, minutes);
  }

  async recordPomodoro(daily, title, category, period, minutes) {
    await this.app.fileManager.processFrontMatter(daily, frontmatter => {
      frontmatter['专注分钟'] = (Number(frontmatter['专注分钟']) || 0) + minutes;
      frontmatter['番茄数'] = (Number(frontmatter['番茄数']) || 0) + 1;
      const field = `${category}分钟`;
      frontmatter[field] = (Number(frontmatter[field]) || 0) + minutes;
    });
    const stamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    await this.appendToSubsection('📊 今日复盘', '🍅 番茄记录', `- ${stamp} · ${title} · ${category} · ${minutes} 分钟 · ${this.periodLabel(period)}`);
    new Notice(`已保存 ${minutes} 分钟专注记录`);
  }

  async ensureDaily() {
    this.dailyPath = `${DAILY_FOLDER}/${localDate()}.md`;
    let file = this.app.vault.getAbstractFileByPath(this.dailyPath);
    if (file) return file;
    const folder = this.app.vault.getAbstractFileByPath(DAILY_FOLDER);
    if (!folder) await this.app.vault.createFolder(DAILY_FOLDER);
    const date = localDate();
    const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(new Date());
    const previous = this.app.vault.getMarkdownFiles().filter(item => item.path.startsWith(`${DAILY_FOLDER}/`) && /^\d{4}-\d{2}-\d{2}\.md$/.test(item.name) && item.basename < date).sort((a,b) => b.basename.localeCompare(a.basename))[0];
    let carried = [];
    if (previous) {
      const old = await this.app.vault.read(previous);
      carried = old.split(/\r?\n/)
        .filter(line => /^\s*- \[ \] \S/.test(line) && !line.includes('#habit'))
        .map(line => {
          let next = line.replace(/\s*\[(?:due|completion|time|period)::[^\]]+\]/g, '').replace(/\s*#延迟\b/g, '').trimEnd();
          const oldPriority = next.match(/\[priority::\s*(high|medium|low)\]/)?.[1];
          if (!next.includes('[tier::')) next += ` [tier:: ${oldPriority === 'high' ? 'focus' : oldPriority === 'low' ? 'later' : 'today'}]`;
          return `${next.replace(/\s*\[priority::[^\]]+\]/g, '').replace(/#工作学习/g, '#工作')} [due:: ${date}]`;
        })
        .slice(0, 30);
    }
    const body = this.buildDaily(date, weekday, carried)
      .replace(/\n---\n\n## 💡 随手灵感\n[\s\S]*?(?=\n---\n\n## )/, '');
    return await this.app.vault.create(this.dailyPath, body);
  }

  buildDaily(date, weekday, carried = []) {
    const work = carried.filter(line => line.includes('#工作') || line.includes('#工作学习'));
    const study = carried.filter(line => line.includes('#学习') && !line.includes('#工作学习'));
    const life = carried.filter(line => line.includes('#生活'));
    const uncategorized = carried.filter(line => !line.includes('#工作') && !line.includes('#学习') && !line.includes('#生活'));
    work.push(...uncategorized);
    const lines = list => list.length ? list.join('\n') : '';
    return `---\ntype: daily\ndate: ${date}\nweekday: ${weekday}\n目标完成度: 0\n心情: 3\n睡眠时长: 0\n专注分钟: 0\n工作分钟: 0\n学习分钟: 0\n生活分钟: 0\n番茄数: 0\nthoughts: []\ntags:\n  - daily\n---\n\n# 📅 ${date} · ${weekday}\n\n> [!quote] 今日提醒\n> 先清空脑袋，再选出真正重要的一两件事。\n\n---\n\n## ✅ Todo\n\n### 💼 工作\n\n${lines(work)}\n\n### 📚 学习\n\n${lines(study)}\n\n### 🌿 生活\n\n${lines(life)}\n\n---\n\n## 💡 随手灵感\n\n\n---\n\n## 🔎 想法与思考\n\n\`\`\`dataview\nTABLE WITHOUT ID thought.time AS "时间", thought.text AS "记录", thought.tag AS "标签"\nFLATTEN thoughts AS thought\nWHERE file.path = this.file.path\n\`\`\`\n\n---\n\n## 🗓️ 今日安排\n\n\`\`\`dataview\nTABLE WITHOUT ID choice(task.period = "morning", "上午", choice(task.period = "afternoon", "下午", "晚上")) AS "时段", task.text AS "Todo"\nFROM "1.Daily"\nFLATTEN file.tasks AS task\nWHERE file.path = this.file.path AND task.period\nSORT task.period ASC\n\`\`\`\n\n---\n\n## 🔗 当日关联笔记\n\n\`\`\`dataview\nLIST FROM "" WHERE file.path != this.file.path AND (dateformat(file.ctime, "yyyy-MM-dd") = this.file.name OR contains(file.inlinks, this.file.link))\nSORT file.mtime DESC\nLIMIT 15\n\`\`\`\n\n---\n\n## 📊 今日复盘\n\n| 指标 | 今日数据 |\n| --- | ---: |\n| 🎯 专注时长 | \`= this.专注分钟\` 分钟 |\n| 🍅 番茄数 | \`= this.番茄数\` |\n| 💼 工作 | \`= this.工作分钟\` 分钟 |\n| 📚 学习 | \`= this.学习分钟\` 分钟 |\n| 🌿 生活 | \`= this.生活分钟\` 分钟 |\n\n### 🍅 番茄记录\n\n\n> [!note] 调整计划\n> \n\n---\n\n## 📅 日历明日任务\n\n> 今天未完成的 Todo 会在创建明日日记时，自动进入明日对应分类。\n\n\`\`\`dataview\nTASK\nFROM "1.Daily"\nWHERE file.path = this.file.path AND !completed\nSORT choice(contains(text, "[tier:: focus]"), 1, choice(contains(text, "[tier:: today]"), 2, 3)) ASC\nGROUP BY choice(contains(text, "#工作"), "💼 工作", choice(contains(text, "#学习"), "📚 学习", "🌿 生活"))\n\`\`\`\n`;
  }

  async modifyDaily(transform) {
    const file = await this.ensureDaily();
    const before = await this.app.vault.read(file);
    const after = transform(before);
    if (after === before) return;
    this.writing = true;
    await this.app.vault.modify(file, after);
    window.setTimeout(() => { this.writing = false; }, 150);
  }

  parseTasks(content) {
    return content.split(/\r?\n/).filter(line => /^\s*- \[[ xX]\]\s+\S/.test(line)).map(line => {
      const text = line.replace(/^\s*- \[[ xX]\]\s+/, '');
      const oldPriority = text.match(/\[priority::\s*(high|medium|low)\]/)?.[1];
      return {
        line,
        done: /^\s*- \[[xX]\]/.test(line),
        text,
        category: text.includes('#生活') ? '生活' : (text.includes('#学习') && !text.includes('#工作学习')) ? '学习' : '工作',
        tier: text.match(/\[tier::\s*(focus|today|later)\]/)?.[1] || (oldPriority === 'high' ? 'focus' : oldPriority === 'low' ? 'later' : 'today'),
        period: text.match(/\[period::\s*(morning|afternoon|evening)\]/)?.[1] || '',
        displayText: text.replace(/\s*\[(?:due|time|completion|priority|tier|period)::[^\]]+\]\s*/g, ' ').replace(/#(?:工作学习|工作|学习|生活|延迟)/g, '').trim()
      };
    });
  }

  parsePomodoroLogs(content) {
    return this.subsectionBody(content, '📊 今日复盘', '🍅 番茄记录').split(/\r?\n/).map(line => {
      const match = line.match(/^-\s+\d{1,2}:\d{2}\s+·\s+(.+?)\s+·\s+(工作|学习|生活)\s+·\s+(\d+)\s+分钟\s+·\s+(上午|下午|晚上)$/);
      if (!match) return null;
      return { title: match[1], category: match[2], minutes: Number(match[3]), period: ({ 上午: 'morning', 下午: 'afternoon', 晚上: 'evening' })[match[4]] };
    }).filter(Boolean);
  }

  taskLine(task, patch = {}) {
    const title = patch.title ?? task.displayText;
    const category = patch.category ?? task.category;
    const tier = patch.tier ?? task.tier;
    const period = patch.period ?? task.period;
    const completion = task.text.match(/\[completion::[^\]]+\]/)?.[0] || '';
    return `- [${task.done ? 'x' : ' '}] ${title} #${category} [tier:: ${tier}] [due:: ${localDate()}]${period ? ` [period:: ${period}]` : ''}${completion ? ` ${completion}` : ''}`;
  }

  async addDailyTask(title, category, tier) {
    if (tier === 'focus') {
      const daily = await this.ensureDaily(); const content = await this.app.vault.read(daily);
      if (this.parseTasks(content).filter(task => !task.done && task.tier === 'focus').length >= 2) return new Notice('今日重点最多保留 2 个，请先调整现有重点');
    }
    const heading = category === '学习' ? '📚 学习' : category === '生活' ? '🌿 生活' : '💼 工作';
    await this.appendToSubsection('✅ Todo', heading, `- [ ] ${title} #${category} [tier:: ${tier}] [due:: ${localDate()}]`);
  }

  async updateTaskMeta(oldLine, patch) {
    const daily = await this.ensureDaily(); const content = await this.app.vault.read(daily);
    const task = this.parseTasks(content).find(item => item.line === oldLine);
    if (!task) return;
    if (patch.tier === 'focus' && task.tier !== 'focus' && this.parseTasks(content).filter(item => !item.done && item.tier === 'focus').length >= 2) {
      new Notice('今日重点最多保留 2 个，请先取消一个重点');
      return this.refreshViews();
    }
    const newLine = this.taskLine(task, patch);
    if (patch.category && patch.category !== task.category) {
      const heading = patch.category === '学习' ? '📚 学习' : patch.category === '生活' ? '🌿 生活' : '💼 工作';
      await this.modifyDaily(body => {
        const lines = body.split(/\r?\n/); const index = lines.indexOf(oldLine); if (index >= 0) lines.splice(index, 1);
        const without = lines.join('\n');
        const pattern = new RegExp(`(^## ✅ Todo\\s*\\r?\\n[\\s\\S]*?^### ${escapeRegExp(heading)}\\s*\\r?\\n)([\\s\\S]*?)(?=^---\\s*$|^### |^## |(?![\\s\\S]))`, 'm');
        const match = without.match(pattern);
        return match ? without.replace(pattern, `${match[1]}${match[2].trimEnd()}\n${newLine}\n\n`) : without;
      });
      return this.refreshViews();
    }
    await this.replaceExactLine(oldLine, newLine);
  }

  sectionBody(content, heading) {
    const pattern = new RegExp(`^## ${escapeRegExp(heading)}\\s*\\r?\\n([\\s\\S]*?)(?=^---\\s*$|^## |(?![\\s\\S]))`, 'm');
    return content.match(pattern)?.[1] || '';
  }

  subsectionBody(content, section, subsection) {
    const pattern = new RegExp(`^## ${escapeRegExp(section)}\\s*\\r?\\n[\\s\\S]*?^### ${escapeRegExp(subsection)}\\s*\\r?\\n([\\s\\S]*?)(?=^### |^---\\s*$|^## |(?![\\s\\S]))`, 'm');
    return content.match(pattern)?.[1] || '';
  }

  normalizeSectionBody(body) {
    return String(body || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  async setSection(heading, body) {
    const compactBody = this.normalizeSectionBody(body);
    await this.modifyDaily(content => {
      const pattern = new RegExp(`(^## ${escapeRegExp(heading)}\\s*\\r?\\n)[\\s\\S]*?(?=^---\\s*$|^## |(?![\\s\\S]))`, 'm');
      const replacement = `$1\n${compactBody}\n\n`;
      const updated = pattern.test(content) ? content.replace(pattern, replacement) : `${content.trimEnd()}\n\n## ${heading}\n\n${compactBody}\n`;
      return updated.replace(/\n{3,}/g, '\n\n');
    });
  }

  async appendToSection(heading, line) {
    await this.modifyDaily(content => {
      const pattern = new RegExp(`(^## ${escapeRegExp(heading)}\\s*\\r?\\n)([\\s\\S]*?)(?=^---\\s*$|^## |(?![\\s\\S]))`, 'm');
      const match = content.match(pattern);
      if (!match) return `${content.trimEnd()}\n\n## ${heading}\n\n${line}\n`;
      return content.replace(pattern, `${match[1]}${match[2].trimEnd()}\n${line}\n\n`);
    });
    await this.refreshViews();
  }

  async appendToSubsection(section, subsection, line) {
    await this.modifyDaily(content => {
      const pattern = new RegExp(`(^## ${escapeRegExp(section)}\\s*\\r?\\n[\\s\\S]*?^### ${escapeRegExp(subsection)}\\s*\\r?\\n)([\\s\\S]*?)(?=^---\\s*$|^### |^## |(?![\\s\\S]))`, 'm');
      const match = content.match(pattern);
      if (!match) return `${content.trimEnd()}\n\n## ${section}\n\n### ${subsection}\n\n${line}\n`;
      return content.replace(pattern, `${match[1]}${match[2].trimEnd()}\n${line}\n\n`);
    });
    await this.refreshViews();
  }

  async replaceExactLine(oldLine, newLine) {
    await this.modifyDaily(content => {
      const lines = content.split(/\r?\n/); const index = lines.indexOf(oldLine);
      if (index >= 0) lines[index] = newLine;
      return lines.join('\n');
    });
    await this.refreshViews();
  }

  async setTaskTime(oldLine, time) {
    const withoutTime = oldLine.replace(/\s*\[time::[^\]]+\]/g, '');
    const newLine = time ? `${withoutTime} [time:: ${time}]` : withoutTime;
    await this.replaceExactLine(oldLine, newLine);
  }

  async deleteExactLine(oldLine) {
    await this.modifyDaily(content => {
      const lines = content.split(/\r?\n/);
      const index = lines.indexOf(oldLine);
      if (index >= 0) lines.splice(index, 1);
      return lines.join('\n').replace(/\n{3,}/g, '\n\n');
    });
    new Notice('任务已从今日日记删除');
    await this.refreshViews();
  }

  async refreshViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (typeof view.renderPreservingScroll === 'function') await view.renderPreservingScroll();
      else await view.render();
    }
  }

  async openFile(file) { await this.app.workspace.getLeaf('tab').openFile(file); }
  async openPath(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) return this.openFile(file);
    new Notice(`没有找到：${path}`);
  }
  async createQuickNote(folder, prefix) {
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder);
    let path = `${folder}/${prefix}-${localDate()}-${localTime()}.md`;
    let number = 2;
    while (this.app.vault.getAbstractFileByPath(path)) path = `${folder}/${prefix}-${localDate()}-${localTime()}-${number++}.md`;
    const file = await this.app.vault.create(path, `---\ncreated: ${new Date().toISOString()}\n---\n\n# ${prefix}\n\n`);
    await this.openFile(file);
  }
};
