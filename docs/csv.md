# Formats CSV

Les fichiers sont encodés en UTF-8 avec BOM, séparateur virgule et fins de ligne CRLF. Les guillemets doubles sont échappés selon les règles CSV usuelles.

Les imports ajoutent des éléments avec de nouveaux identifiants. Ils ne remplacent pas les éléments existants. Les lignes invalides sont ignorées et signalées dans l’interface.

## Épargne — `savings`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom du compte |
| `balance` | oui | Solde actuel |
| `goal_amount` | non | Montant de l’objectif, `0` par défaut |
| `goal_date` | non | Date ISO `AAAA-MM-JJ` |

## Investissements — `investments`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom de la ligne |
| `type` | oui | `etf`, `stock`, `crypto`, `fund` ou `other` |
| `quantity` | oui | Quantité détenue |
| `purchase_price` | oui | Prix d’achat unitaire |
| `current_price` | oui | Prix actuel unitaire |
| `currency` | non | Code ISO à trois lettres ; devise du coffre par défaut et devise unique acceptée |

## Immobilier — `properties`

| Colonne | Obligatoire | Description |
| --- | --- | --- |
| `name` | oui | Nom du bien |
| `usage` | oui | `primary` ou `rental` |
| `address` | non | Adresse |
| `purchase_price` | oui | Prix d’achat |
| `purchase_expenses` | non | Frais d’acquisition |
| `current_value` | oui | Valeur actuelle |
| `loan_amount` | non | Montant initial du crédit |
| `loan_outstanding` | non | Capital restant dû |
| `monthly_loan_payment` | non | Mensualité de crédit |
| `monthly_rent` | non | Loyer mensuel brut |
| `monthly_charges` | non | Charges mensuelles |
| `vacancy_rate` | non | Taux de vacance entre `0` et `1` ; `0.05` pour 5 % |

## Limites des CSV

Les exports CSV sont des vues simplifiées. Ils ne contiennent pas les mouvements d’épargne, les instantanés historiques, les révisions ni les métadonnées de synchronisation. Pour une sauvegarde complète, utilisez **Exporter la sauvegarde chiffrée** dans **Données & synchronisation**.
