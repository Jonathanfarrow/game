export class DialogUI {
  private container: HTMLElement;
  private textElement: HTMLElement;
  private nameElement: HTMLElement;
  private optionsContainer: HTMLElement;
  private isVisible: boolean = false;

  constructor() {
    this.container = document.createElement('div');
    this.container.style.position = 'absolute';
    this.container.style.bottom = '20px';
    this.container.style.left = '50%';
    this.container.style.transform = 'translateX(-50%)';
    this.container.style.width = '600px';
    this.container.style.padding = '20px';
    this.container.style.background = 'rgba(20, 20, 30, 0.95)';
    this.container.style.border = '2px solid #444';
    this.container.style.borderRadius = '8px';
    this.container.style.color = '#fff';
    this.container.style.fontFamily = 'sans-serif';
    this.container.style.display = 'none';
    this.container.style.zIndex = '1000';
    this.container.style.boxShadow = '0 0 20px rgba(0,0,0,0.5)';

    this.nameElement = document.createElement('div');
    this.nameElement.style.fontSize = '18px';
    this.nameElement.style.fontWeight = 'bold';
    this.nameElement.style.marginBottom = '10px';
    this.nameElement.style.color = '#ffd700';
    this.container.appendChild(this.nameElement);

    this.textElement = document.createElement('div');
    this.textElement.style.fontSize = '16px';
    this.textElement.style.lineHeight = '1.5';
    this.textElement.style.marginBottom = '20px';
    this.container.appendChild(this.textElement);

    this.optionsContainer = document.createElement('div');
    this.optionsContainer.style.display = 'flex';
    this.optionsContainer.style.gap = '10px';
    this.optionsContainer.style.justifyContent = 'flex-end';
    this.container.appendChild(this.optionsContainer);

    document.body.appendChild(this.container);
  }

  public show(name: string, text: string, options: { label: string, action: () => void }[] = []) {
    this.nameElement.textContent = name;
    this.textElement.textContent = text;
    this.optionsContainer.innerHTML = '';

    if (options.length === 0) {
      options.push({ label: 'Close', action: () => this.hide() });
    }

    options.forEach(opt => {
      const btn = document.createElement('button');
      btn.textContent = opt.label;
      btn.style.padding = '8px 16px';
      btn.style.background = '#333';
      btn.style.border = '1px solid #555';
      btn.style.color = '#fff';
      btn.style.borderRadius = '4px';
      btn.style.cursor = 'pointer';
      btn.onmouseover = () => btn.style.background = '#444';
      btn.onmouseout = () => btn.style.background = '#333';
      btn.onclick = () => {
        opt.action();
        // Only hide if it's the close button or explicitly handled
        if (opt.label === 'Close') this.hide();
      };
      this.optionsContainer.appendChild(btn);
    });

    this.container.style.display = 'block';
    this.isVisible = true;
  }

  public hide() {
    this.container.style.display = 'none';
    this.isVisible = false;
  }

  public get visible(): boolean {
    return this.isVisible;
  }
}









