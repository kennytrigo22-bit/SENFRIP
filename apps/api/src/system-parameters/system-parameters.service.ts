import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import { SystemParameterKey } from "@katikati/shared";
import { SystemParameterType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

// Cache en mémoire des paramètres système (§7.8) : lus depuis la table
// `SystemParameter` au démarrage et invalidés à chaque écriture depuis le
// back-office admin, pour éviter une requête DB à chaque lecture d'une valeur
// métier (taux de commission, délais, seuils...) sans jamais coder ces valeurs
// en dur dans le code applicatif.
@Injectable()
export class SystemParametersService implements OnModuleInit {
  private readonly logger = new Logger(SystemParametersService.name);
  private cache = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.reload();
  }

  async reload() {
    const parameters = await this.prisma.systemParameter.findMany();
    this.cache = new Map(parameters.map((p) => [p.key, p.value]));
    this.logger.log(`${this.cache.size} paramètres système chargés en cache.`);
  }

  private getRaw(key: SystemParameterKey): string {
    const value = this.cache.get(key);
    if (value === undefined) {
      throw new Error(
        `Paramètre système manquant : "${key}". Vérifiez la table system_parameters (seed).`,
      );
    }
    return value;
  }

  getInt(key: SystemParameterKey): number {
    return parseInt(this.getRaw(key), 10);
  }

  getDecimal(key: SystemParameterKey): number {
    return parseFloat(this.getRaw(key));
  }

  getBoolean(key: SystemParameterKey): boolean {
    return this.getRaw(key) === "true";
  }

  // Pour un paramètre ajouté après coup : tant que le seed n'a pas été
  // relancé, la valeur par défaut s'applique au lieu de faire échouer l'appel.
  getBooleanOr(key: SystemParameterKey, fallback: boolean): boolean {
    const value = this.cache.get(key);
    return value === undefined ? fallback : value === "true";
  }

  getIntOr(key: SystemParameterKey, fallback: number): number {
    const value = this.cache.get(key);
    const parsed = value === undefined ? NaN : parseInt(value, 10);
    return Number.isNaN(parsed) ? fallback : parsed;
  }

  getString(key: SystemParameterKey): string {
    return this.getRaw(key);
  }

  getJson<T>(key: SystemParameterKey): T {
    return JSON.parse(this.getRaw(key)) as T;
  }

  // Back-office (§7.8) : lecture/écriture des paramètres système sans jamais
  // toucher au code applicatif ni redéployer.
  listAll() {
    return this.prisma.systemParameter.findMany({ orderBy: { key: "asc" } });
  }

  async updateValue(key: string, value: string, updatedByUserId: string) {
    const parameter = await this.prisma.systemParameter.findUnique({ where: { key } });
    if (!parameter) {
      throw new NotFoundException(`Paramètre système "${key}" introuvable.`);
    }
    this.assertValueMatchesType(parameter.type, value);

    const updated = await this.prisma.systemParameter.update({
      where: { key },
      data: { value, updatedByUserId },
    });
    await this.reload();
    return updated;
  }

  private assertValueMatchesType(type: SystemParameterType, value: string) {
    switch (type) {
      case SystemParameterType.INTEGER:
        if (!/^-?\d+$/.test(value)) {
          throw new BadRequestException("La valeur doit être un nombre entier.");
        }
        break;
      case SystemParameterType.DECIMAL:
        if (Number.isNaN(Number(value))) {
          throw new BadRequestException("La valeur doit être un nombre décimal.");
        }
        break;
      case SystemParameterType.BOOLEAN:
        if (value !== "true" && value !== "false") {
          throw new BadRequestException('La valeur doit être "true" ou "false".');
        }
        break;
      case SystemParameterType.JSON:
        try {
          JSON.parse(value);
        } catch {
          throw new BadRequestException("La valeur doit être un JSON valide.");
        }
        break;
      case SystemParameterType.STRING:
        break;
    }
  }
}
