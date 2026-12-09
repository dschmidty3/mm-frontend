import { render, screen, waitFor } from '@testing-library/react';
import TinyMceBookViewer from './TinyMceBookViewer';
import tinymce from '../utils/tinymceSetup';

beforeEach(() => {
  tinymce.__reset();
  jest.clearAllMocks();
});

function getEditor(container) {
  const textarea = container.querySelector('textarea');
  return tinymce.get(textarea.id);
}

describe('TinyMceBookViewer', () => {
  it('renders a hidden textarea seeded with the initial html', () => {
    const { container } = render(<TinyMceBookViewer html="<p>Hello</p>" contentStyle="" />);
    const textarea = container.querySelector('textarea');
    expect(textarea).toHaveStyle({ visibility: 'hidden' });
    expect(textarea.defaultValue).toBe('<p>Hello</p>');
  });

  it('initializes tinymce with the selector matching the textarea id', () => {
    const { container } = render(<TinyMceBookViewer html="<p>Hello</p>" contentStyle="" />);
    const textarea = container.querySelector('textarea');
    expect(tinymce.init).toHaveBeenCalledWith(
      expect.objectContaining({ selector: `#${textarea.id}` })
    );
  });

  it('passes contentStyle through to tinymce.init as content_style', () => {
    render(<TinyMceBookViewer html="<p>x</p>" contentStyle="body { color: red; }" />);
    expect(tinymce.init).toHaveBeenCalledWith(
      expect.objectContaining({ content_style: 'body { color: red; }' })
    );
  });

  it('sets the editor content to the html prop once initialized', async () => {
    const { container } = render(<TinyMceBookViewer html="<p>Hello</p>" contentStyle="" />);
    await waitFor(() => expect(getEditor(container).getContent()).toBe('<p>Hello</p>'));
  });

  it('puts the editor into readonly mode when readOnly is true (the default)', async () => {
    const { container } = render(<TinyMceBookViewer html="<p>x</p>" contentStyle="" />);
    await waitFor(() => expect(getEditor(container)).toBeDefined());
    expect(getEditor(container).mode.set).toHaveBeenCalledWith('readonly');
  });

  it('does not set readonly mode when readOnly is false', async () => {
    const { container } = render(<TinyMceBookViewer html="<p>x</p>" contentStyle="" readOnly={false} />);
    await waitFor(() => expect(getEditor(container)).toBeDefined());
    expect(getEditor(container).mode.set).not.toHaveBeenCalled();
  });

  it('calls onEditorChange with the live content when the editor fires a change event', async () => {
    const onEditorChange = jest.fn();
    const { container } = render(
      <TinyMceBookViewer html="<p>x</p>" contentStyle="" readOnly={false} onEditorChange={onEditorChange} />
    );
    await waitFor(() => expect(getEditor(container)).toBeDefined());

    const editor = getEditor(container);
    editor.setContent('<p>edited</p>');
    editor.__fire('Change');

    expect(onEditorChange).toHaveBeenCalledWith('<p>edited</p>');
  });

  it('updates content in place (no re-init) when only the html prop changes', async () => {
    const { container, rerender } = render(<TinyMceBookViewer html="<p>v1</p>" contentStyle="css-a" />);
    await waitFor(() => expect(getEditor(container)).toBeDefined());
    expect(tinymce.init).toHaveBeenCalledTimes(1);

    rerender(<TinyMceBookViewer html="<p>v2</p>" contentStyle="css-a" />);

    await waitFor(() => expect(getEditor(container).getContent()).toBe('<p>v2</p>'));
    expect(tinymce.init).toHaveBeenCalledTimes(1); // still just the one init call
  });

  it('fully re-initializes when contentStyle changes (margins/fonts can\'t hot-swap)', async () => {
    const { container, rerender } = render(<TinyMceBookViewer html="<p>v1</p>" contentStyle="css-a" />);
    await waitFor(() => expect(getEditor(container)).toBeDefined());

    rerender(<TinyMceBookViewer html="<p>v1</p>" contentStyle="css-b" />);

    await waitFor(() => expect(tinymce.init).toHaveBeenCalledTimes(2));
    expect(tinymce.init).toHaveBeenLastCalledWith(expect.objectContaining({ content_style: 'css-b' }));
  });

  it('removes the editor instance on unmount', async () => {
    const { container, unmount } = render(<TinyMceBookViewer html="<p>x</p>" contentStyle="" />);
    await waitFor(() => expect(getEditor(container)).toBeDefined());
    const editor = getEditor(container);

    unmount();

    expect(editor.remove).toHaveBeenCalledTimes(1);
  });
});
