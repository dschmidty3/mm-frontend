import 'fake-indexeddb/auto';
import { saveWorkflowFile, removeWorkflowFile, loadWorkflowFiles, clearWorkflowFiles } from './fileStore';

function makeFile(name, content = 'hello world', type = 'text/plain') {
  return new File([content], name, { type });
}

// Each test gets a clean IndexedDB so records don't leak between tests.
beforeEach(async () => {
  // eslint-disable-next-line no-undef
  indexedDB = new IDBFactory();
});

describe('saveWorkflowFile / loadWorkflowFiles', () => {
  it('rejects when record.id is missing', async () => {
    await expect(saveWorkflowFile({ file: makeFile('a.txt') })).rejects.toThrow(/record.id/);
  });

  it('rejects when record.file is missing', async () => {
    await expect(saveWorkflowFile({ id: '1' })).rejects.toThrow(/record.file/);
  });

  it('saves a file and loads it back with the expected shape', async () => {
    const file = makeFile('manuscript.txt');
    await saveWorkflowFile({ id: 'f1', file, name: 'manuscript.txt', tag: 'Main Manuscript' });

    const all = await loadWorkflowFiles();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: 'f1', name: 'manuscript.txt', tag: 'Main Manuscript', type: 'text/plain' });
    expect(all[0].file).toBeInstanceOf(File);
    expect(all[0].file.name).toBe('manuscript.txt');
    expect(all[0].file.size).toBe(file.size);
  });

  it('defaults name to the File\'s own name and tag to "Main Manuscript" when omitted', async () => {
    const file = makeFile('cover.jpg', 'x', 'image/jpeg');
    await saveWorkflowFile({ id: 'f2', file });

    const [saved] = await loadWorkflowFiles();
    expect(saved.name).toBe('cover.jpg');
    expect(saved.tag).toBe('Main Manuscript');
  });

  it('overwrites an existing record when saved again with the same id', async () => {
    await saveWorkflowFile({ id: 'f1', file: makeFile('a.txt'), tag: 'Main Manuscript' });
    await saveWorkflowFile({ id: 'f1', file: makeFile('a.txt'), tag: 'Book Cover' });

    const all = await loadWorkflowFiles();
    expect(all).toHaveLength(1);
    expect(all[0].tag).toBe('Book Cover');
  });

  it('stores and loads multiple files independently', async () => {
    await saveWorkflowFile({ id: 'f1', file: makeFile('a.txt') });
    await saveWorkflowFile({ id: 'f2', file: makeFile('b.txt') });

    const all = await loadWorkflowFiles();
    expect(all.map((f) => f.id).sort()).toEqual(['f1', 'f2']);
  });

  it('loadWorkflowFiles returns [] when nothing has been saved', async () => {
    expect(await loadWorkflowFiles()).toEqual([]);
  });
});

describe('removeWorkflowFile', () => {
  it('removes exactly the targeted record', async () => {
    await saveWorkflowFile({ id: 'f1', file: makeFile('a.txt') });
    await saveWorkflowFile({ id: 'f2', file: makeFile('b.txt') });

    await removeWorkflowFile('f1');

    const all = await loadWorkflowFiles();
    expect(all.map((f) => f.id)).toEqual(['f2']);
  });

  it('is a no-op (does not throw) for a non-existent id', async () => {
    await expect(removeWorkflowFile('does-not-exist')).resolves.toBeUndefined();
  });

  it('is a no-op for a falsy id', async () => {
    await expect(removeWorkflowFile(undefined)).resolves.toBeUndefined();
  });
});

describe('clearWorkflowFiles', () => {
  it('removes all stored records', async () => {
    await saveWorkflowFile({ id: 'f1', file: makeFile('a.txt') });
    await saveWorkflowFile({ id: 'f2', file: makeFile('b.txt') });

    await clearWorkflowFiles();

    expect(await loadWorkflowFiles()).toEqual([]);
  });
});
