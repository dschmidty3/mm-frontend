import { printFormattedBook, downloadFormattedHtml, requestBackendConversion } from './exportBook';

describe('printFormattedBook', () => {
  it('writes a standalone HTML document into a hidden iframe and calls print()', async () => {
    const printSpy = jest.fn();
    const focusSpy = jest.fn();
    let capturedIframe = null;

    // jsdom doesn't implement contentWindow.print/focus, and (unlike real
    // browsers) doesn't reliably fire the iframe's 'load' event for content
    // set via document.write() — stub the former and manually fire the latter.
    const origAppendChild = document.body.appendChild.bind(document.body);
    jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      const result = origAppendChild(node);
      if (node.tagName === 'IFRAME') {
        node.contentWindow.print = printSpy;
        node.contentWindow.focus = focusSpy;
        capturedIframe = node;
      }
      return result;
    });

    // printFormattedBook's executor runs synchronously up through doc.write()/
    // close() before returning the Promise, so the iframe + onload handler
    // already exist by the time this call returns.
    const promise = printFormattedBook({ html: '<p>Hello</p>', css: 'body { color: red; }', title: 'My Book' });
    expect(capturedIframe).not.toBeNull();
    capturedIframe.dispatchEvent(new Event('load'));

    await promise;

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(focusSpy).toHaveBeenCalledTimes(1);

    document.body.appendChild.mockRestore();
  });

  it('resolves even if the iframe/print machinery throws', async () => {
    jest.spyOn(document.body, 'appendChild').mockImplementation(() => {
      throw new Error('boom');
    });

    await expect(
      printFormattedBook({ html: '<p>x</p>', css: '', title: 'x' })
    ).rejects.toThrow('boom');

    document.body.appendChild.mockRestore();
  });
});

describe('downloadFormattedHtml', () => {
  let createObjectURLSpy;
  let revokeObjectURLSpy;
  let clickSpy;

  beforeEach(() => {
    createObjectURLSpy = jest.fn(() => 'blob:mock-url');
    revokeObjectURLSpy = jest.fn();
    window.URL.createObjectURL = createObjectURLSpy;
    window.URL.revokeObjectURL = revokeObjectURLSpy;
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    clickSpy.mockRestore();
    delete window.URL.createObjectURL;
    delete window.URL.revokeObjectURL;
  });

  it('creates an object URL, clicks a download link, and revokes the URL', () => {
    downloadFormattedHtml({ html: '<p>Hello</p>', css: '', title: 'My Book', filename: 'my-book.html' });

    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-url');
  });

  it('derives a safe filename from the title when none is given', () => {
    let capturedDownloadName = null;
    const origAppendChild = document.body.appendChild.bind(document.body);
    const appendSpy = jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.tagName === 'A') capturedDownloadName = node.download;
      return origAppendChild(node);
    });

    downloadFormattedHtml({ html: '<p>x</p>', css: '', title: 'My Cool Book!' });

    expect(capturedDownloadName).toBe('My_Cool_Book_.html');
    appendSpy.mockRestore();
  });

  it('falls back to a generic filename when there is no title at all', () => {
    let capturedDownloadName = null;
    const origAppendChild = document.body.appendChild.bind(document.body);
    const appendSpy = jest.spyOn(document.body, 'appendChild').mockImplementation((node) => {
      if (node.tagName === 'A') capturedDownloadName = node.download;
      return origAppendChild(node);
    });

    downloadFormattedHtml({ html: '<p>x</p>', css: '' });

    expect(capturedDownloadName).toBe('book.html');
    appendSpy.mockRestore();
  });
});

describe('requestBackendConversion', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('POSTs html/css/rules/format as JSON and returns the blob on success', async () => {
    const fakeBlob = new Blob(['pdf-bytes']);
    global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(fakeBlob) });

    const result = await requestBackendConversion({
      html: '<p>x</p>',
      css: 'body{}',
      rules: { trimSize: {} },
      format: 'epub',
      apiBase: 'https://api.test',
      accessToken: 'tok123',
    });

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.test/convertFormattedBook.php',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer tok123' }),
      })
    );
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.format).toBe('epub');
    expect(result).toBe(fakeBlob);
  });

  it('omits the Authorization header when no access token is given', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(new Blob()) });
    await requestBackendConversion({ html: '', css: '', rules: {}, apiBase: 'https://api.test' });

    const headers = global.fetch.mock.calls[0][1].headers;
    expect(headers.Authorization).toBeUndefined();
  });

  it('throws with the backend\'s error body when the response is not ok', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, text: () => Promise.resolve('server exploded') });

    await expect(
      requestBackendConversion({ html: '', css: '', rules: {}, apiBase: 'https://api.test' })
    ).rejects.toThrow('server exploded');
  });

  it('falls back to a generic HTTP-status error when the body is empty', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503, text: () => Promise.resolve('') });

    await expect(
      requestBackendConversion({ html: '', css: '', rules: {}, apiBase: 'https://api.test' })
    ).rejects.toThrow(/503/);
  });
});
