import { fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import NewTodo from '@/app/new-todo';
import NewPost from '@/app/new-post';
import { emailMessage } from '@/lib/api';
import { takeOpenThread } from '@/lib/layout';
import { renderScreen, screen } from './support/render';

describe('new to-do', () => {
  it('needs a name before it can save', async () => {
    await renderScreen(<NewTodo />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Turn in field-trip form'), '   ');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('saves the to-do with its kid and assignee, then closes', async () => {
    const { fake } = await renderScreen(<NewTodo />);
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Turn in field-trip form'), ' Pack lunches ');
    await fireEvent.press(screen.getByText('Molly'));
    await fireEvent.press(screen.getByText('Nate (you)'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(fake.writes).toContainEqual({
      table: 'todos', op: 'insert', filters: {},
      values: { arrangement_id: 'arr-sj', title: 'Pack lunches', due: null, child_id: 'k1', assigned_to: 'nate', created_by: 'nate' },
    });
  });

  it('cancels without saving', async () => {
    const { fake } = await renderScreen(<NewTodo />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(router.back).toHaveBeenCalled();
    expect(fake.writes).toEqual([]);
  });
});

describe('new conversation', () => {
  async function post(options) {
    const result = await renderScreen(<NewPost />, options);
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Fall break plans'), 'Thanksgiving');
    await fireEvent.changeText(screen.getByPlaceholderText('Start the conversation…'), 'Who hosts this year?');
    await fireEvent.press(screen.getByRole('button', { name: 'Post' }));
    await waitFor(() => expect(emailMessage).toHaveBeenCalled());
    return result;
  }

  it('posts, emails the other home, and opens the conversation', async () => {
    const { fake } = await post();
    expect(fake.writes).toContainEqual({
      table: 'posts', op: 'insert', filters: {},
      values: { arrangement_id: 'arr-sj', title: 'Thanksgiving', body: 'Who hosts this year?', author: 'nate' },
    });
    expect(emailMessage).toHaveBeenCalledWith('arr-sj', 'Thanksgiving', 'Who hosts this year?', 'post');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/thread/new-id'));
  });

  it('goes back to Messages on a wide screen, with the new conversation open', async () => {
    await post({ wide: true });
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled();
    expect(takeOpenThread()).toBe('new-id');
  });
});
