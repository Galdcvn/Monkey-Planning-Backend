import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface FetchTitleBody {
  url: string;
}

interface ClickUpRawTask {
  id?: string;
  name?: string;
  url?: string;
  status?: { status?: string; color?: string };
  points?: number | null;
}

interface ClickUpTasksPage {
  tasks?: ClickUpRawTask[];
  last_page?: boolean;
}

export interface ClickUpSprintTask {
  id: string;
  title: string;
  url: string;
  status?: string;
  statusColor?: string;
  points?: number | null;
}

type ClickUpCollectionTarget =
  | { kind: 'list'; id: string }
  | { kind: 'view'; id: string; fallbackListId?: string };

const MAX_PAGES = 10;

@Controller('clickup')
export class ClickupController {
  private readonly token: string | undefined;

  constructor(private readonly config: ConfigService) {
    this.token = this.config.get<string>('CLICKUP_API_TOKEN');
  }

  private extractTaskId(url: string): string | null {
    // Formato antigo: /t/{taskId}
    // Formato novo:   /t/{teamId}/{taskId}
    // O ID real da tarefa é sempre o último segmento após /t/.
    const cleanUrl = url.split(/[?#]/)[0];
    const match = /\/t\/([a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)\/?$/.exec(
      cleanUrl,
    );
    if (!match) return null;
    const segments = match[1].split('/');
    const last = segments[segments.length - 1];
    // Ignora sufixos de rota interna (ex.: /t/{team}/{task}/TASK, LIST_VIEW)
    if (last === 'TASK' || last === 'LIST_VIEW' || last === 'view') {
      return segments.length > 1 ? segments[segments.length - 2] : null;
    }
    return last;
  }

  private extractCollectionTarget(url: string): ClickUpCollectionTarget | null {
    const cleanUrl = url.trim().split(/[?#]/)[0].replace(/\/+$/, '');

    // List direta: /v/li/{listId} ou /v/l/li/{listId} ou /v/b/li/{listId}
    const listMatch = /\/li\/([a-zA-Z0-9_-]+)$/.exec(cleanUrl);
    if (listMatch) {
      return { kind: 'list', id: listMatch[1] };
    }

    // View (List View, Board View, etc.): /{teamId}/v/l/{viewId} ou /v/b/{viewId}
    // Exemplo: https://app.clickup.com/9013743687/v/l/8cm5m27-36273
    const viewMatch = /\/v\/[a-z]+\/([a-zA-Z0-9_-]+)$/.exec(cleanUrl);
    if (viewMatch) {
      const viewId = viewMatch[1];
      const embeddedList = /^6-(\d+)-\d+$/.exec(viewId);
      return {
        kind: 'view',
        id: viewId,
        fallbackListId: embeddedList ? embeddedList[1] : undefined,
      };
    }

    return null;
  }

  @Post('title')
  async fetchTitle(@Body() body: FetchTitleBody) {
    const data = await this.fetchTask(body);
    return { title: data.name ?? null };
  }

  @Post('task')
  async fetchTaskDetails(@Body() body: FetchTitleBody) {
    return this.fetchTask(body);
  }

  @Post('sprint')
  async fetchSprintTasks(
    @Body() body: FetchTitleBody,
  ): Promise<{ tasks: ClickUpSprintTask[] }> {
    const target = body?.url ? this.extractCollectionTarget(body.url) : null;
    if (!target) {
      throw new BadRequestException(
        'Link de Sprint/Lista do ClickUp inválido.',
      );
    }

    let rawTasks: ClickUpRawTask[];
    if (target.kind === 'list') {
      rawTasks = await this.fetchPaginatedTasks(
        (page) =>
          `https://api.clickup.com/api/v2/list/${encodeURIComponent(target.id)}/task?page=${page}`,
      );
    } else {
      try {
        rawTasks = await this.fetchPaginatedTasks(
          (page) =>
            `https://api.clickup.com/api/v2/view/${encodeURIComponent(target.id)}/task?page=${page}`,
        );
      } catch (err) {
        if (!target.fallbackListId) throw err;
        rawTasks = await this.fetchPaginatedTasks(
          (page) =>
            `https://api.clickup.com/api/v2/list/${encodeURIComponent(target.fallbackListId!)}/task?page=${page}`,
        );
      }
    }

    const tasks: ClickUpSprintTask[] = rawTasks
      .filter((t): t is ClickUpRawTask & { id: string; name: string } =>
        Boolean(t.id && t.name?.trim()),
      )
      .map((t) => ({
        id: t.id,
        title: t.name.trim(),
        url: t.url ?? `https://app.clickup.com/t/${t.id}`,
        status: t.status?.status,
        statusColor: t.status?.color,
        points: t.points ?? null,
      }));

    return { tasks };
  }

  private async fetchPaginatedTasks(
    buildUrl: (page: number) => string,
  ): Promise<ClickUpRawTask[]> {
    const collected: ClickUpRawTask[] = [];

    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await fetch(buildUrl(page), {
        headers: {
          Authorization: this.token ?? '',
        },
      });

      if (res.status === 401 || res.status === 403) {
        throw new BadRequestException(
          'Token do ClickUp não configurado ou sem permissão.',
        );
      }
      if (!res.ok) {
        throw new BadRequestException(
          'Não foi possível buscar as tarefas da Sprint no ClickUp.',
        );
      }

      const data = (await res.json()) as ClickUpTasksPage;
      const batch = Array.isArray(data.tasks) ? data.tasks : [];
      collected.push(...batch);

      if (data.last_page === true || batch.length === 0) {
        break;
      }
    }

    return collected;
  }

  private async fetchTask(body: FetchTitleBody): Promise<Record<string, unknown>> {
    const taskId = body?.url ? this.extractTaskId(body.url) : null;
    if (!taskId) {
      throw new BadRequestException('Link do ClickUp inválido.');
    }

    const apiUrl = `https://api.clickup.com/api/v2/task/${encodeURIComponent(taskId)}`;
    const res = await fetch(apiUrl, {
      headers: {
        Authorization: this.token ?? '',
      },
    });

    if (res.status === 401 || res.status === 403) {
      throw new BadRequestException(
        'Token do ClickUp não configurado ou sem permissão.',
      );
    }
    if (!res.ok) {
      throw new BadRequestException('Não foi possível buscar a tarefa no ClickUp.');
    }

    const data = (await res.json()) as Record<string, unknown>;
    return data;
  }
}
