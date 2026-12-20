typedef unsigned int uint32_t;

volatile uint32_t shared_value = 111;

uint32_t provider_x_get(void)
{
    return shared_value;
}
