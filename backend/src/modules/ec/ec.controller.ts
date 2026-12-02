import { BadRequestException, Body, Controller, Get, HttpCode, HttpException, Param, Post, Query, Req, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedRequest } from '../../common/interfaces/auth.interface.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { ecDocumentLink, getEc, searchSro, submitEc } from '../../lib/legiscore.js';
import { EcSearchDto } from './dto/ec.dto.js';

const idPattern = /^[A-Za-z0-9_-]{4,64}$/;
const filePattern = /^[\w.\- ]{1,120}$/;
// Each search costs a LegiScore credit, so every signed-in buyer gets a daily allowance (EC_DAILY_LIMIT, default 10).
const searchesToday = new Map<string, { count: number; resetsAt: number }>();

function apiKey(): string {
  const key = process.env.LEGISCORE_API_KEY?.trim();
  if (!key) throw new ServiceUnavailableException('Encumbrance Certificates are not available yet. The service has not been set up.');
  return key;
}
function dailyLimit() { const n = Number(process.env.EC_DAILY_LIMIT); return Number.isInteger(n) && n > 0 ? n : 10; }

// LegiScore errors carry the HTTP status to show; anything unexpected is reported as a gateway problem.
async function upstream<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); }
  catch (error) {
    if (error instanceof HttpException) throw error;
    const e = error as { name?: string; message?: string; status?: number };
    const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 502;
    throw new HttpException(e.name === 'AbortError' ? 'The registration service did not answer in time. Try again.' : e.message || 'The registration service failed.', status);
  }
}

@ApiTags('encumbrance-certificate')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ec')
export class EcController {
  @Get('sro')
  @Throttle({ default: { limit: 40, ttl: 60000 } })
  @ApiOperation({ summary: 'Find Andhra Pradesh Sub-Registrar Offices by name' })
  async sro(@Query('q') q = '') {
    const text = String(q).trim();
    if (text.length < 2) return { options: [] };
    const key = apiKey();
    return { options: await upstream(() => searchSro(text.slice(0, 60), key)) };
  }

  @Post('search')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Start an Encumbrance Certificate search by office, document number and year' })
  async search(@Body() input: EcSearchDto, @Req() request: AuthenticatedRequest) {
    const key = apiKey();
    const userId = request.user.user.id, now = Date.now();
    let usage = searchesToday.get(userId);
    if (!usage || usage.resetsAt <= now) { usage = { count: 0, resetsAt: now + 86400000 }; searchesToday.set(userId, usage); }
    if (usage.count >= dailyLimit()) throw new HttpException(`You can request ${dailyLimit()} certificates a day. Try again tomorrow.`, 429);
    // A fresh key per attempt, so a failed search can be retried at once.
    const result = await upstream(() => submitEc({ sro: input.sro, docNo: input.docNo, year: input.year, applicantName: input.applicantName || undefined }, key, `ec-${randomUUID()}`));
    usage.count += 1;
    return result;
  }

  @Get('search/:id')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Check the progress and result of a certificate search' })
  async status(@Param('id') id: string) {
    if (!idPattern.test(id)) throw new BadRequestException('Invalid search id.');
    const key = apiKey();
    return upstream(() => getEc(id, key));
  }

  @Get('search/:id/document')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'A one-hour link to the certificate PDF of a finished search' })
  async document(@Param('id') id: string, @Query('file') file = '') {
    if (!idPattern.test(id) || !filePattern.test(String(file))) throw new BadRequestException('Invalid search id or file.');
    const key = apiKey();
    return { url: await upstream(() => ecDocumentLink(id, String(file), key)) };
  }
}
