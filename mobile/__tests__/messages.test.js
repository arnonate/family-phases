import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import Messages from '@/app/(tabs)/messages';
import { emailMessage } from '@/lib/api';
import { openThreadNext } from '@/lib/layout';
import { makeFixture } from './support/fixture';
import { renderScreen, screen } from './support/render';

describe('on a phone', () => {
  it('lists conversations by latest activity and opens one as a screen', async () => {
    await renderScreen(<Messages />);
    const titles = screen.getAllByText(/Spring break plans|Dentist reminder/).map(t => t.props.children);
    expect(titles).toEqual(['Spring break plans', 'Dentist reminder']);
    expect(screen.getByText(/Nate replied/)).toBeTruthy();
    // Nothing opens beside the list
    expect(screen.queryByText('Beach or mountains?')).toBe(null);

    await fireEvent.press(screen.getByText('Dentist reminder'));
    expect(router.push).toHaveBeenCalledWith('/thread/p2');
  });

  it('says whether my latest message has been seen', async () => {
    await renderScreen(<Messages />);
    // Christin opened Spring break plans after my reply; nobody has opened mine
    expect(screen.getByText('Seen by Christin')).toBeTruthy();
    expect(screen.getByText('Not seen yet')).toBeTruthy();
  });

  it('filters by arrangement', async () => {
    await renderScreen(<Messages />, { fixture: makeFixture({ two: true }) });
    expect(screen.getByText('Kai’s recital')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Jude & Molly' }));
    expect(screen.queryByText('Kai’s recital')).toBe(null);
    expect(screen.getByText('Spring break plans')).toBeTruthy();
  });

  it('starts a conversation in the selected arrangement', async () => {
    await renderScreen(<Messages />, { fixture: makeFixture({ two: true }) });
    await fireEvent.press(screen.getByRole('button', { name: 'Kai' }));
    await fireEvent.press(screen.getByRole('button', { name: '+ New' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/new-post', params: { arr: 'arr-kc' } });
  });
});

describe('on a wide screen', () => {
  it('shows the latest conversation beside the list, and switches on tap', async () => {
    await renderScreen(<Messages />, { wide: true });
    expect(screen.getByText('Beach or mountains?')).toBeTruthy();
    expect(screen.getByText('Beach!')).toBeTruthy();

    await fireEvent.press(screen.getByText('Dentist reminder'));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Beach or mountains?')).toBe(null);
    expect(screen.getAllByText('Dentist reminder')).toHaveLength(2);   // the row and the pane
  });

  it('opens the conversation handed over by Today', async () => {
    openThreadNext('p2');
    await renderScreen(<Messages />, { wide: true });
    expect(screen.queryByText('Beach or mountains?')).toBe(null);
    expect(screen.getAllByText('Dentist reminder')).toHaveLength(2);
  });

  it('records that I read a conversation whose latest message is theirs', async () => {
    const fixture = makeFixture();
    const p1 = fixture.arrangements[0].posts[0];
    p1.post_comments.push({ id: 'c2', body: 'Mountains', author: 'chris', created_at: new Date().toISOString(), profiles: p1.profiles });
    const { fake } = await renderScreen(<Messages />, { wide: true, fixture });
    expect(fake.rpcs).toContainEqual({ fn: 'mark_seen', args: { kind: 'post', item: 'p1' } });
    // The latest message is theirs, so only my own conversation shows a receipt
    expect(screen.queryByText(/Seen by/)).toBe(null);
    expect(screen.getAllByText('Not seen yet')).toHaveLength(1);
  });

  it("doesn't record a read when the latest message is mine", async () => {
    const { fake } = await renderScreen(<Messages />, { wide: true });
    expect(fake.rpcs.filter(r => r.fn === 'mark_seen')).toEqual([]);
    expect(screen.getByText(/^Seen by Christin · /)).toBeTruthy();
  });

  it('posts a reply and emails the other home', async () => {
    const { fake } = await renderScreen(<Messages />, { wide: true });
    await fireEvent.changeText(screen.getByPlaceholderText('Reply…'), '  See you then ');
    await fireEvent.press(screen.getByLabelText('Send'));
    await waitFor(() => expect(fake.writes).toContainEqual({
      table: 'post_comments', op: 'insert', filters: {},
      values: { post_id: 'p1', arrangement_id: 'arr-sj', author: 'nate', body: 'See you then' },
    }));
    expect(emailMessage).toHaveBeenCalledWith('arr-sj', 'Spring break plans', 'See you then', 'reply');
  });

  it('lets me delete only my own conversations', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => buttons[1].onPress());
    const { fake } = await renderScreen(<Messages />, { wide: true });
    // Christin started the open one
    expect(screen.queryByLabelText('Delete conversation')).toBe(null);

    await fireEvent.press(screen.getByText('Dentist reminder'));
    await fireEvent.press(screen.getByLabelText('Delete conversation'));
    await waitFor(() => expect(fake.writes).toContainEqual(
      { table: 'posts', op: 'delete', values: undefined, filters: { id: 'p2' } }));
  });
});
